import { createContext, useContext, useEffect, useState } from "react";
import { request, ApiError } from "@/services/api";
export const root = "/super-admin";
export const api = "/api" + root;
export type Access = { role: string; sections: string[]; proof: string; codes?: string[]; passwordOnly?: boolean };
export const Session = createContext<Access>({ role: "", sections: [], proof: "" });
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 }).format(
    paise / 100,
  );
export function title(value: string) {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/-/g, " ")
    .replace(/^./, (s) => s.toUpperCase());
}
export const time = (s: string) =>
  new Date(s).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
export function platform<T>(path: string, proof: string, body?: unknown, signal?: AbortSignal) {
  return request<T>(api + path, {
    cache: "no-store",
    headers: { "X-Platform-Proof": proof },
    signal,
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  }).catch((e) => {
    if (proof && e instanceof ApiError && e.status === 403) window.dispatchEvent(new Event("platform-locked"));
    throw e;
  });
}
export function usePlatform<T>(path: string) {
  const { proof } = useContext(Session);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ path: string; data?: T; error?: string; status?: number }>();
  useEffect(() => {
    const ctl = new AbortController();
    setResult(undefined);
    platform<T>(path, proof, undefined, ctl.signal)
      .then((data) => {
        if (!ctl.signal.aborted) setResult({ path, data });
      })
      .catch((e) => {
        if (!ctl.signal.aborted) setResult({ path, error: e.message, status: e instanceof ApiError ? e.status : undefined });
      });
    return () => ctl.abort();
  }, [path, proof, revision]);
  return { ...(result?.path === path ? result : {}), retry: () => setRevision((n) => n + 1) };
}
