import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import CookieConsent, { CookieSettings } from "@/components/CookieConsent";
import ProductPage from "@/pages/storefront/ProductPage";
import { Promotions } from "@/premium/Campaign";
import { blankCampaign } from "@/premium/campaignData";

const shop = vi.hoisted(() => ({
  root: "/s/field", store: { id: "one", slug: "field" },
  products: [{ id: "shirt" }], website: { template: { id: "orbit" } },
}));
vi.mock("@/pages/storefront/Storefront", () => ({ useShop: () => shop }));
vi.mock("@/premium/api", () => ({
  useData: () => ({
    data: {
      rows: [{ ...blankCampaign(), type: "Announcement", heading: "Sale", _id: "a", updatedAt: "1" }],
      now: new Date().toISOString(),
    },
    dataUpdatedAt: Date.now(),
  }),
}));

function visit() {
  // No backend fixture is needed to exercise the store's browsing preferences.
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/s/field/products/shirt"]}>
        <CookieConsent>
          <Promotions slug="field" />
          <Routes><Route path="/s/:slug/products/:id" element={<ProductPage />} /></Routes>
          <CookieSettings />
        </CookieConsent>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const button = (name: string) => screen.getByRole("button", { name });
const banner = () => screen.queryByRole("region", { name: "Cookie preferences" });
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  for (const key of ["techvstore_cookies", "sidebar:state", "unrelated"]) {
    document.cookie = key + "=; Path=/; Max-Age=0";
  }
});

it("keeps optional storage off before consent and after rejecting, including on return", () => {
  const view = visit();
  expect(banner()).toBeVisible();
  expect(button("Accept")).toBeEnabled();
  expect(button("Reject")).toBeEnabled();
  expect(sessionStorage.getItem("viewed:one")).toBeNull();
  fireEvent.click(button("Dismiss promotion"));
  expect(screen.queryByText("Sale")).toBeNull();
  expect(sessionStorage.getItem("hide:field:a1")).toBeNull();
  fireEvent.click(button("Reject"));
  expect(banner()).toBeNull();
  expect(document.cookie).toContain("techvstore_cookies=rejected");
  view.unmount();
  visit();
  expect(banner()).toBeNull();
  expect(screen.getByText("Sale")).toBeVisible();
  expect(sessionStorage.getItem("viewed:one")).toBeNull();
});

it("remembers acceptance and allows withdrawal without clearing carts, sign-in or checkout", () => {
  const local = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => local.get(key),
    setItem: (key: string, value: string) => local.set(key, value),
    removeItem: (key: string) => local.delete(key),
  });
  const view = visit();
  fireEvent.click(button("Accept"));
  fireEvent.click(button("Dismiss promotion"));
  expect(document.cookie).toContain("techvstore_cookies=accepted");
  expect(sessionStorage.getItem("viewed:one")).toBe('["shirt"]');
  expect(sessionStorage.getItem("hide:field:a1")).toBe("1");
  view.unmount();
  visit();
  expect(banner()).toBeNull();
  expect(screen.queryByText("Sale")).toBeNull();
  sessionStorage.setItem("store-checkout-sign-in", "checkout");
  localStorage.setItem("public-store-cart:one", "cart");
  localStorage.setItem("token", "session");
  document.cookie = "sidebar:state=true; Path=/";
  document.cookie = "unrelated=1; Path=/";
  fireEvent.click(button("Cookie settings"));
  expect(banner()).toHaveFocus();
  fireEvent.click(button("Reject"));
  expect(button("Cookie settings")).toHaveFocus();
  expect(sessionStorage.getItem("viewed:one")).toBeNull();
  expect(sessionStorage.getItem("hide:field:a1")).toBeNull();
  expect(document.cookie).not.toContain("sidebar:state");
  expect(document.cookie).toContain("unrelated=1");
  expect(localStorage.getItem("public-store-cart:one")).toBe("cart");
  expect(localStorage.getItem("token")).toBe("session");
  expect(sessionStorage.getItem("store-checkout-sign-in")).toBe("checkout");
});

it("ignores an invalid cookie and picks up changes from another tab on focus", () => {
  document.cookie = "techvstore_cookies=invalid; Path=/";
  visit();
  expect(banner()).toBeVisible();
  fireEvent.click(button("Accept"));
  document.cookie = "techvstore_cookies=rejected; Path=/";
  fireEvent.focus(window);
  expect(sessionStorage.getItem("viewed:one")).toBeNull();
  fireEvent.click(button("Cookie settings"));
  expect(screen.getByText("Optional storage is off.")).toBeVisible();
  fireEvent.keyDown(button("Accept"), { key: "Escape" });
  expect(banner()).toBeNull();
  expect(document.cookie).toContain("techvstore_cookies=rejected");
});

it("respects the choice for this page when the browser blocks cookies", () => {
  vi.spyOn(Document.prototype, "cookie", "get").mockImplementation(() => { throw new Error("blocked"); });
  vi.spyOn(Document.prototype, "cookie", "set").mockImplementation(() => { throw new Error("blocked"); });
  visit();
  fireEvent.click(button("Reject"));
  fireEvent.focus(window);
  expect(banner()).toBeNull();
  expect(sessionStorage.getItem("viewed:one")).toBeNull();
});
