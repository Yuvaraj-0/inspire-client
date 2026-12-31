import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/context/AuthContext";

const account = { id: "owner", email: "owner@example.test", role: "user" };
const request = vi.fn<typeof fetch>();
let saved: Map<string, string>;

function Page() {
  const { user, sessionExpired } = useAuth();
  return <p>{user?.email ?? (sessionExpired ? "expired" : "guest")}</p>;
}

async function tick(ms = 0) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

async function openPage(path = "/dashboard/products") {
  history.replaceState(null, "", path);
  const view = render(<AuthProvider><Page /></AuthProvider>);
  await tick();
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
  saved = new Map([["token", "saved"], ["user", JSON.stringify(account)]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    removeItem: (key: string) => saved.delete(key),
  });
  vi.stubGlobal("sessionStorage", { getItem: () => null, removeItem: vi.fn() });
  vi.stubGlobal("fetch", request.mockReset());
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

it("waits offline without losing the sign-in, then reconnects once", async () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  request.mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(Response.json(account));
  await openPage();
  await tick(60000);
  expect(screen.getByRole("alert")).toHaveTextContent("You’re offline");
  expect(request).toHaveBeenCalledTimes(1);
  expect(saved.get("token")).toBe("saved");
  online.mockReturnValue(true);
  await act(async () => { window.dispatchEvent(new Event("online")); });
  expect(screen.getByText(account.email)).toBeVisible();
  expect(request).toHaveBeenCalledTimes(2);
});

it("shows progress, bounds stalled reads and offers a manual retry after the last attempt", async () => {
  request.mockImplementation((_url, options) => new Promise((_, reject) => {
    options.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  }));
  await openPage();
  await tick(4000);
  expect(screen.getByRole("status")).toHaveTextContent("Checking your sign-in");
  await tick(120000);
  expect(request).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
  expect(saved.get("token")).toBe("saved");
  expect(screen.queryByText(account.email)).toBeNull();
});

it("honors Retry-After and does not repeat rate-limited requests", async () => {
  request.mockResolvedValueOnce(new Response(null, { status: 502 }))
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "10" } }));
  await openPage("/super-admin");
  await tick(1500);
  expect(screen.getByRole("button", { name: "Retry in 10s" })).toBeDisabled();
  await tick(10000);
  expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
  expect(request).toHaveBeenCalledTimes(2);
  expect(saved.get("token")).toBe("saved");
});

it("never trusts an invalid response or displays its contents", async () => {
  request.mockResolvedValueOnce(Response.json({ error: "private diagnostics" }));
  await openPage();
  expect(screen.getByRole("alert")).toHaveTextContent("couldn’t verify your account");
  expect(screen.queryByText(/private diagnostics/)).toBeNull();
  expect(saved.get("token")).toBe("saved");
});

it("cancels scheduled retries when leaving the page", async () => {
  request.mockRejectedValue(new TypeError("unreachable"));
  const page = await openPage();
  page.unmount();
  await tick(10000);
  expect(request).toHaveBeenCalledTimes(1);
});

it("does not clear a newer sign-in when an earlier check expires", async () => {
  request.mockImplementationOnce(async () => {
    saved.set("token", "new-session");
    return new Response(null, { status: 401 });
  });
  await openPage();
  expect(saved.get("token")).toBe("new-session");
  expect(screen.queryByText("expired")).toBeNull();
});

it("keeps customer pages accessible without replaying failed checks", async () => {
  request.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await openPage("/checkout");
  await tick(10000);
  expect(screen.getByText("guest")).toBeVisible();
  expect(request).toHaveBeenCalledTimes(1);
  expect(saved.get("token")).toBe("saved");
});
