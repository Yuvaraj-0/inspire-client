import type { AuthUser } from "@/context/AuthContext";
import { apiEndpoint } from "@/lib/apiEndpoint";

export type SessionIssue = "offline" | "network" | "unavailable" | "busy" | "blocked" | "invalidResponse";
type CheckResult =
  | { state: "verified"; account: AuthUser }
  | { state: "expired" }
  | { state: "failed"; issue: SessionIssue; retryAfter?: number };

// Retry-After can be either a number of seconds or an HTTP date.
function retryTime(value: string | null) {
  if (!value) return;
  const time = /^\d+$/.test(value) ? Date.now() + Number(value) * 1000 : Date.parse(value);
  return time > Date.now() && Number.isFinite(time) ? time : undefined;
}

export async function checkSession(token: string, signal: AbortSignal): Promise<CheckResult> {
  try {
    const response = await fetch(apiEndpoint("/auth/me"), {
      headers: { Authorization: `Bearer ${token}` },
      signal, cache: "no-store", redirect: "error",
    });
    if (response.status === 401) return { state: "expired" };
    if (!response.ok) {
      const status = response.status;
      const issue = status === 429 ? "busy" : status === 403 ? "blocked"
        : status === 408 || status >= 500 ? "unavailable" : "invalidResponse";
      return { state: "failed", issue, retryAfter: retryTime(response.headers.get("retry-after")) };
    }
    const account = await response.json();
    if (typeof account?.id !== "string" || !account.id || typeof account.email !== "string" ||
        !account.email || !["user", "admin"].includes(account.role)) {
      return { state: "failed", issue: "invalidResponse" };
    }
    return { state: "verified", account };
  } catch (error) {
    if (!navigator.onLine) return { state: "failed", issue: "offline" };
    if (signal.aborted) return { state: "failed", issue: "unavailable" };
    return { state: "failed", issue: error instanceof SyntaxError ? "invalidResponse" : "network" };
  }
}
