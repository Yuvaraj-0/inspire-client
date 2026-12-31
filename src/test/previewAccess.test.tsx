// @vitest-environment-options {"url":"http://localhost:8080/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Navigate, useLocation } from "react-router-dom";
import { authPage } from "@/lib/authDestination";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { sessionToken } from "@/lib/sessionToken";

const api = vi.hoisted(() => ({ base: "http://localhost:3001" }));
vi.mock("@/lib/apiEndpoint", () => ({ apiEndpoint: (path: string) => api.base + path }));

function Page() {
  const { user, logout, openLocalPreview } = useAuth();
  const { pathname, search } = useLocation();
  if (!user && pathname !== "/signin") return <Navigate replace to={authPage("/signin", pathname)} />;
  return <>
    <p>{pathname} {user?.role || "guest"}</p>
    <p>{search}</p>
    {openLocalPreview && <button onClick={openLocalPreview}>Continue with local preview</button>}
    <Link to="/super-admin">Platform</Link>
    <button onClick={logout}>Sign out</button>
  </>;
}

function open(path = "/signin?returnTo=/dashboard/website") {
  return render(<MemoryRouter initialEntries={[path]}>
    <AuthProvider><Page/></AuthProvider>
  </MemoryRouter>);
}

beforeEach(() => {
  api.base = "http://localhost:3001";
  const tab = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => tab.get(key) ?? null,
    setItem: (key: string, value: string) => tab.set(key, value),
    removeItem: (key: string) => tab.delete(key),
  });
  vi.stubGlobal("localStorage", { getItem: vi.fn(() => null), setItem: vi.fn(), removeItem: vi.fn() });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

it("opens the requested local workspace without credentials and keeps the admin session in memory", async () => {
  vi.mocked(fetch).mockImplementation(async (url, options) => {
    expect(url).toBe("http://localhost:3001/auth/preview-session");
    const { workspace } = JSON.parse(String(options?.body));
    return Response.json({ token: workspace, user: { id: workspace, role: workspace === "admin" ? "admin" : "user" } });
  });
  open();
  await screen.findByText("/dashboard/website user");
  expect(sessionToken()).toBe("shop");
  fireEvent.click(screen.getByText("Platform"));
  await screen.findByText("/super-admin admin");
  expect(sessionToken()).toBe("admin");
  fireEvent.click(screen.getByText("Sign out"));
  expect(sessionToken()).toBeNull();
  await screen.findByText("/signin guest");
  expect(screen.getByText("?returnTo=/super-admin")).toBeVisible();
  fireEvent.click(screen.getByText("Continue with local preview"));
  await screen.findByText("/super-admin admin");
  expect(localStorage.setItem).not.toHaveBeenCalled();
  expect(localStorage.removeItem).not.toHaveBeenCalled();
});

it("keeps the seller signed out across reloads and protected routes until explicit sign-in", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ token: "shop", user: { id: "shop", role: "user" } }));
  vi.mocked(localStorage.getItem).mockReturnValue("unrelated-saved-account");
  const view = open("/dashboard/marketing/campaigns");
  await screen.findByText("/dashboard/marketing/campaigns user");
  fireEvent.click(screen.getByText("Sign out"));
  await screen.findByText("/signin guest");
  expect(screen.getByText("?returnTo=/dashboard/marketing/campaigns")).toBeVisible();
  expect(screen.queryByText("Local preview closed.")).toBeNull();
  view.unmount();
  const reload = open("/signin?returnTo=/dashboard/marketing/campaigns");
  await screen.findByText("/signin guest");
  reload.unmount();
  open("/dashboard");
  await screen.findByText("/signin guest");
  expect(sessionToken()).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(localStorage.removeItem).not.toHaveBeenCalled();
});

it("uses ordinary sign-in when the preview API is disabled", async () => {
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 404 }));
  open();
  await screen.findByText("/signin guest");
  expect(sessionToken()).toBeNull();
  expect(screen.queryByText("Continue with local preview")).toBeNull();
});

it("never requests a preview session from a hosted backend", async () => {
  api.base = "https://api.example.test";
  open();
  await screen.findByText("/signin guest");
  expect(fetch).not.toHaveBeenCalled();
});
