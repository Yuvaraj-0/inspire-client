import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthProvider } from "@/context/AuthContext";
import { authDestination } from "@/lib/authDestination";
import SignInPage from "@/pages/SignInPage";
import Platform from "@/platform/Platform";

vi.mock("@/platform/Reports", () => ({ default: () => <p>Admin report</p> }));
vi.mock("@/platform/Records", () => ({ default: () => <p>Admin records</p> }));
vi.mock("@/platform/Plans", () => ({ default: () => null }));

const owner = { id: "owner", email: "owner@example.test", role: "user" };
const seller = { id: "seller", email: "seller@example.test", role: "user" };
const access = { role: "owner", passwordOnly: true, sections: ["overview", "stores"], proof: "fixture" };
const saved = new Map<string, string>();
const check = vi.fn<(token: string | null) => Response>();
const login = vi.fn<() => Response>();

function open(path = "/super-admin", session?: string) {
  if (session) saved.set("token", session);
  history.replaceState(null, "", path);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/super-admin/*" element={<Platform />} />
            <Route path="/signin" element={<SignInPage />} />
            <Route path="/dashboard" element={<p>Seller home</p>} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  check.mockReset().mockReturnValueOnce(Response.json({ access }));
  login.mockReset().mockImplementation(() => Response.json({ token: "fresh", user: owner }));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) || null,
    setItem: (key: string, value: string) => saved.set(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const token = new Headers(init.headers).get("Authorization");
    const path = new URL(url, location.href).pathname;
    if (path === "/auth/me") return Response.json(token === "Bearer seller" ? seller : owner);
    if (path === "/auth/providers") return Response.json({ google: true });
    if (path === "/auth/email/config") return Response.json({ available: false });
    if (path === "/auth/login") return login();
    if (path === "/api/super-admin/access") return check(token);
    throw new Error("Unexpected request " + path);
  }));
});
afterEach(() => {
  cleanup();
  saved.clear();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

function submit() {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: owner.email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "fixture-only" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
}

it("opens the requested admin section with a fresh password grant and no enrollment", async () => {
  open("/super-admin/stores");
  await screen.findByText("Super admin sign in");
  expect(screen.queryByText("Sign Up")).toBeNull();
  expect(location.search).toBe("?returnTo=/super-admin/stores");
  submit();
  expect(await screen.findByText("Admin records")).toBeVisible();
  expect(check).toHaveBeenCalledWith("Bearer fresh");
  expect(location.pathname).toBe("/super-admin/stores");
  expect(screen.queryByText(/authenticator/i)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Lock" }));
  await screen.findByText("Super admin sign in");
  expect(saved.has("token")).toBe(false);
});

it("lets a seller switch accounts in one step without granting access or clearing the seller on failure", async () => {
  check.mockReset().mockReturnValueOnce(Response.json({ error: "Platform permission required" }, { status: 403 }))
    .mockReturnValueOnce(Response.json({ access }));
  login.mockReturnValueOnce(Response.json({ error: "Invalid email or password" }, { status: 401 }));
  open("/super-admin", "seller");
  await screen.findByText(/current account doesn’t have admin access/);
  expect(screen.queryByText("Admin report")).toBeNull();
  expect(screen.getByRole("link", { name: "Return to seller dashboard" })).toHaveAttribute("href", "/dashboard");
  submit();
  await screen.findByText("Invalid email or password");
  expect(saved.get("token")).toBe("seller");
  submit();
  expect(await screen.findByText("Admin report")).toBeVisible();
  expect(check.mock.calls).toEqual([["Bearer seller"], ["Bearer fresh"]]);
});

it.each([401, 200])("requests a fresh login for a stale admin session (%s)", async status => {
  check.mockReset().mockReturnValueOnce(status === 401
    ? Response.json({ error: "Sign in again" }, { status })
    : Response.json({ recent: false, enrolled: true }));
  open("/super-admin/plans", "expired");
  await screen.findByText(/admin session expired/);
  expect(location.search).toBe("?returnTo=/super-admin/plans");
  expect(screen.queryByText(/Set up authenticator/)).toBeNull();
});

it("retries temporary errors without displaying raw hosting errors or clearing the session", async () => {
  check.mockReset().mockReturnValueOnce(new Response("<html>gateway error</html>", { status: 502 }))
    .mockReturnValueOnce(Response.json({ access }));
  open("/super-admin", "saved");
  await screen.findByText(/couldn’t check admin access/);
  expect(screen.queryByText(/gateway error/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("Admin report")).toBeVisible();
  expect(saved.get("token")).toBe("saved");
  expect(login).not.toHaveBeenCalled();
});

it("retains required staff verification and ignores unknown or external return paths", async () => {
  check.mockReset().mockReturnValueOnce(Response.json({ role: "support", enrolled: true, recent: true }));
  open("/super-admin", "staff");
  expect(await screen.findByLabelText("Authenticator or recovery code")).toBeVisible();
  expect(screen.queryByText("Admin report")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Sign in with another admin account" }));
  await screen.findByText("Super admin sign in");
  expect(location.search).toBe("?returnTo=/super-admin");
  for (const path of ["/super-admin/unknown", "/super-admin/../stores", "/super-admin/stores?next=//example.org", "//example.org"]) {
    expect(authDestination(path)).toBe("/");
  }
});

it("preserves ordinary seller login and registration", async () => {
  open("/signin?returnTo=/dashboard");
  expect(await screen.findByRole("button", { name: "Continue with Google" })).toBeVisible();
  expect(screen.getByText("Sign Up")).toHaveAttribute("href", "/signup?returnTo=/dashboard");
  submit();
  await screen.findByText("Seller home");
  expect(check).not.toHaveBeenCalled();
});
