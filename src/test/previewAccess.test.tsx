// @vitest-environment-options {"url":"http://localhost:8080/"}
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { sessionToken } from "@/lib/sessionToken";

const api = vi.hoisted(() => ({ base: "http://localhost:3001" }));
vi.mock("@/lib/apiEndpoint", () => ({ apiEndpoint: (path: string) => api.base + path }));

function Page() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  return <>
    <p>{pathname} {user?.role || "guest"}</p>
    <Link to="/super-admin">Platform</Link>
    <button onClick={logout}>Sign out</button>
  </>;
}

function open() {
  render(<MemoryRouter initialEntries={["/signin?returnTo=/dashboard/website"]}>
    <AuthProvider><Page/></AuthProvider>
  </MemoryRouter>);
}

beforeEach(() => {
  api.base = "http://localhost:3001";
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
  fireEvent.click(screen.getByText("Reopen preview"));
  await screen.findByText("/super-admin admin");
  expect(localStorage.setItem).not.toHaveBeenCalled();
  expect(localStorage.removeItem).not.toHaveBeenCalled();
});

it("uses ordinary sign-in when the preview API is disabled", async () => {
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 404 }));
  open();
  await screen.findByText("/signin guest");
  expect(sessionToken()).toBeNull();
});

it("never requests a preview session from a hosted backend", async () => {
  api.base = "https://api.example.test";
  open();
  await screen.findByText("/signin guest");
  expect(fetch).not.toHaveBeenCalled();
});
