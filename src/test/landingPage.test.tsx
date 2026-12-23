import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import LandingPage from "@/pages/landing/LandingPage";

const plans = [
  { id: "free", tier: "free", name: "Free", price: 0, productLimit: 10, templateCount: 1 },
  { id: "basic", tier: "basic", name: "Basic", price: 299, productLimit: 100, templateCount: 6 },
  { id: "premium", tier: "premium", name: "Premium", price: 699, productLimit: null, templateCount: 17 },
];
const load = vi.fn();
beforeEach(() => {
  load.mockReset().mockImplementation(async () => Response.json({ plans }));
  vi.stubGlobal("fetch", load);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function renderHome(pricingOnly = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<LandingPage pricingOnly={pricingOnly} />} />
          <Route path="/s/techie" element={<h1>Techie store</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("keeps seller login and free registration on the landing page origin", async () => {
  renderHome();
  const top = within(screen.getByRole("banner"));
  expect(top.getByRole("link", { name: "Store login" })).toHaveAttribute("href", "/signin");
  expect(top.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/signup");
  expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
  expect(screen.getByRole("link", { name: "View pricing" })).toHaveAttribute("href", "#pricing");
  expect(await screen.findByText("₹0")).toBeVisible();
  expect(load).toHaveBeenCalledWith(expect.stringMatching(/\/api\/billing\/plans$/),
    expect.objectContaining({ credentials: "omit", cache: "no-store" }));
  expect(screen.getByText("₹299")).toBeVisible();
  expect(screen.getByText("₹699")).toBeVisible();
  expect(screen.getByText("6 storefront templates")).toBeVisible();
  expect(screen.getByText("Unlimited products")).toBeVisible();
  expect(screen.getByText("Unlimited customer accounts")).toBeVisible();
  expect(screen.getAllByText("WhatsApp ordering")).toHaveLength(3);
  expect(screen.getByText("17 storefront templates")).toBeVisible();
});

it("refreshes edits and new offers in place, then drops hidden plans on tab return", async () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  renderHome();
  expect(await screen.findByText("₹299")).toBeVisible();
  const edited = { ...plans[1], name: "Essential", price: 399, productLimit: 80 };
  const extra = { ...plans[2], id: "studio", name: "Studio", price: 1499, productLimit: 1 };
  load.mockImplementationOnce(async () => Response.json({ plans: [plans[0], edited, plans[2], extra] }));
  await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
  expect(await screen.findByText("Essential")).toBeVisible();
  expect(screen.getByText("₹399")).toBeVisible();
  expect(screen.getByText("Up to 80 products")).toBeVisible();
  expect(screen.queryByText("₹299")).toBeNull();
  expect(screen.getByText("₹1,499")).toBeVisible();
  expect(screen.getByText("Up to 1 product")).toBeVisible();
  expect(screen.getByRole("link", { name: "Get started with Studio" })).toHaveAttribute(
    "href", "/signup?returnTo=/dashboard/billing");
  fireEvent(window, new Event("visibilitychange"));
  await waitFor(() => expect(screen.queryByText("Studio")).toBeNull());
});

it("links to each public information page from the home footer", async () => {
  renderHome();
  await screen.findByText("₹0");
  const footer = screen.getByRole("contentinfo");
  for (const name of ["about", "contact", "privacy", "terms", "shipping", "refunds", "seller-agreement", "pricing"]) {
    expect(footer.querySelector('a[href="/' + name + '"]')).toBeVisible();
  }
});

it("displays the current catalog and refund terms directly on the standalone pricing page", async () => {
  load.mockImplementationOnce(async () => Response.json({ plans: [plans[0], { ...plans[1], price: 421 }] }));
  renderHome(true);
  expect(await screen.findByText("₹421")).toBeVisible();
  expect(screen.queryByText("₹299")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Plans for your store");
  expect(screen.getByText(/within 7 days/)).toBeVisible();
  expect(screen.getByText(/through Razorpay Partner are currently disabled/)).toBeVisible();
});

it("never substitutes hardcoded prices when the catalog is unavailable", async () => {
  load.mockImplementation(async () => new Response(null, { status: 503 }));
  renderHome();
  const retry = await screen.findByRole("button", { name: "Retry pricing" });
  expect(screen.queryByText("₹299")).toBeNull();
  load.mockImplementation(async () => Response.json({ plans }));
  fireEvent.click(retry);
  expect(await screen.findByText("₹299")).toBeVisible();
});

it("opens only a normalized store code and rejects a supplied URL", async () => {
  renderHome();
  fireEvent.click(within(screen.getByRole("banner")).getByText("Find a store"));
  const code = screen.getByLabelText("Store code");
  const submit = screen.getByRole("button", { name: "Open store" });
  fireEvent.change(code, { target: { value: "https://example.test" } });
  fireEvent.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent("Use 3–30 letters");
  fireEvent.change(code, { target: { value: " Techie " } });
  fireEvent.click(submit);
  expect(await screen.findByText("Techie store")).toBeVisible();
});
