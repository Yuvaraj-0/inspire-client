import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SignInPage from "@/pages/SignInPage";
import SignUpPage from "@/pages/SignUpPage";
import Storefront from "@/pages/storefront/Storefront";

const loginWithGoogle = vi.hoisted(() => vi.fn());
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ loginWithGoogle }) }));
vi.mock("@/premium/Wishlist", () => ({ Extras: ({ children }) => children, WishLink: () => null }));
vi.mock("@/pages/storefront/Theme", () => ({
  StoreFrame: ({ store }) => <h1>{store.name}</h1>,
}));

const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const gateway = () => new Response("<html>Bad gateway</html>", { status: 502 });
const provider = vi.fn<() => Response>();
const catalog = vi.fn<() => Response>();
let client: QueryClient;

function visit(path: string) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/s/:slug" element={<Storefront />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  client = new QueryClient();
  vi.stubGlobal("localStorage", { getItem: () => null });
  loginWithGoogle.mockReset();
  provider.mockReset().mockImplementation(() => Response.json({ google: true }));
  catalog.mockReset().mockImplementation(() =>
    Response.json({ store: { id: "1", name: "Techie", slug: "techie" }, products: [] }));
  vi.stubGlobal("fetch", vi.fn(async (url: string, options: RequestInit) => {
    if ((options.method || "GET") !== "GET") throw Error("Unexpected write");
    switch (new URL(url, location.href).pathname) {
      case "/auth/providers": return provider();
      case "/auth/email/config": return Response.json({ available: false });
      case "/api/public/techie": return catalog();
      case "/api/public/techie/website": return Response.json({});
      default: throw Error("Unexpected URL");
    }
  }));
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each([
  ["/signin", "/dashboard/payments"],
  ["/signup", "/s/techie/checkout"],
])("keeps Google visible on %s through a cold start and preserves the destination", async (page, target) => {
  provider.mockImplementationOnce(gateway);
  visit(page + "?returnTo=" + target);
  const google = screen.getByRole("button", { name: "Continue with Google" });
  expect(google).toBeDisabled();
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "buyer@example.test" } });
  await advance(100);
  expect(screen.getByText(/retry automatically/)).toBeVisible();
  await advance(1_000);
  expect(input).toHaveValue("buyer@example.test");
  expect(google).toBeEnabled();
  expect(loginWithGoogle).not.toHaveBeenCalled();
  fireEvent.click(google);
  expect(loginWithGoogle).toHaveBeenCalledWith(target);
});

it("recovers the catalog automatically and skips retries for a missing store", async () => {
  catalog.mockImplementationOnce(gateway);
  visit("/s/techie");
  await advance(100);
  expect(screen.getByText(/retry automatically/)).toBeVisible();
  await advance(1_000);
  expect(screen.getByRole("heading", { name: "Techie" })).toBeVisible();
  catalog.mockImplementation(() => Response.json({ error: "Store not found" }, { status: 404 }));
  await act(async () => { await client.invalidateQueries({ queryKey: ["public-store"] }); });
  await advance(65_000);
  expect(catalog).toHaveBeenCalledTimes(3);
  expect(screen.getByRole("alert")).toHaveTextContent("Store not found");
});

it("offers manual recovery after bounded retries and respects an explicit disabled setting", async () => {
  provider.mockImplementation(gateway);
  visit("/signin");
  await advance(70_000);
  expect(provider).toHaveBeenCalledTimes(8);
  provider.mockImplementation(() => Response.json({ google: false }));
  fireEvent.click(screen.getByRole("button", { name: "Retry Google sign-in" }));
  await advance(100);
  expect(provider).toHaveBeenCalledTimes(9);
  expect(screen.queryByRole("button", { name: /Google/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Sign In" })).toBeEnabled();
});

it("stops reconnecting when a visitor leaves the page", async () => {
  provider.mockImplementation(() => { throw new TypeError("Failed to fetch"); });
  const page = visit("/signin");
  await advance(100);
  page.unmount();
  await advance(70_000);
  expect(provider).toHaveBeenCalledTimes(1);
});
