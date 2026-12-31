import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { registry } from "@/components/storefront/templates/registry";
import { sampleShop, studioDesign } from "@/components/storefront/templates/studioCollection";
import { PagePreview } from "@/components/storefront/templates/PagePreview";
import GuestCheckout from "@/pages/storefront/GuestCheckout";
import { ShopProvider } from "@/pages/storefront/Storefront";
import { pages } from "@/pages/storefront/informationPages";
import { StoreFrame } from "@/pages/storefront/Theme";
import SellerWebsitePage from "@/pages/SellerWebsite";
import type { CopyPage } from "@/lib/storefrontCopy";
import type { SellerWebsite, StoreTemplate, WebsiteDraft } from "@/services/api";

const session = vi.hoisted(() => ({ user: null as { id: string } | null, token: null }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => session }));

const store = { name: "Field", slug: "field", logo: "", whatsapp: "" };
const products = [{ id: "jacket", category: "denim", name: "Jacket", description: "Light cotton",
  basePrice: 1400, variants: [], images: [] }];
const ids = Object.keys(registry);
const catalog: StoreTemplate[] = ids.map(id => ({
  id, name: id[0].toUpperCase() + id.slice(1), layout: "split",
  primaryColor: "#252525", secondaryColor: "#edeef0", textColor: "#121212",
  backgroundColor: "#ffffff", headingFont: "DM Sans", bodyFont: "DM Sans",
}));
const policy = { enabled: false, heading: "", content: "" };
const draft: WebsiteDraft = {
  labels: { home: "", products: "", about: "", contact: "", featured: "", categories: "", arrivals: "",
    footer: "", contactHeading: "", viewAll: "", storyLink: "" },
  accents: Object.fromEntries(ids.map(id => [id, { caption: "Studio edition", benefits: [] }])),
  template: "orbit",
  branding: { primaryColor: "", secondaryColor: "", textColor: "", backgroundColor: "",
    headingFont: "", bodyFont: "", favicon: "" },
  announcement: { enabled: false, text: "", link: "", backgroundColor: "", textColor: "" },
  hero: { enabled: true, desktopImage: "", mobileImage: "", heading: "Our workshop", subheading: "",
    buttonText: "Shop now", buttonLink: "", textAlignment: "left" },
  homepage: {
    autoplay: false, slideSeconds: 6, customOrder: false, spotlightId: "", featuredProductIds: [],
    featuredCategorySections: [], promotionalBanners: [], showNewArrivals: true, showFeaturedProducts: true,
    showCategories: true, showAboutSection: true, showContactSection: true, showPromotionalBanners: true,
    sectionOrder: ["hero", "categories", "featuredProducts", "newArrivals", "promotionalBanners", "about", "contact"],
  },
  about: { enabled: true, heading: "About Field", description: "In Chennai", brandStory: "We sew", mission: "", image: "" },
  contact: { enabled: true, email: "hello@example.test", phone: "", address: "", mapLink: "", workingHours: "" },
  faq: { enabled: true, items: [{ question: "When?", answer: "Friday" }] },
  policies: { shippingPolicy: policy, returnPolicy: policy, termsAndConditions: policy, privacyPolicy: policy },
  socialLinks: { instagram: "", facebook: "", x: "", youtube: "" },
  seo: { title: "", description: "", socialSharingImage: "" },
};

beforeEach(() => {
  session.user = { id: "owner" };
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("ResizeObserver", class {
    constructor(private update: (entries: unknown[]) => void) {}
    observe() { this.update([{ contentRect: { width: 960 } }]); }
    disconnect() {}
  });
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("localStorage", { getItem: () => null });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

it("shows the seller's checkout and confirmation messages without changing the guest order", async () => {
  session.user = null;
  const line = { productId: products[0].id, color: "", size: "", quantity: 1 };
  const item = { ...line, price: products[0].basePrice, name: products[0].name };
  const quote = { items: [{ ...item, lineAmount: item.price }], totalAmount: item.price, quoteId: "quote-one" };
  const submitted = vi.fn();
  vi.mocked(fetch).mockImplementation(async (url, opts) => {
    const path = new URL(String(url), "https://store.example.test").pathname;
    if (path === "/api/public/field/checkout/quote") return Response.json(quote);
    if (path !== "/api/public/field/orders" || opts?.method !== "POST") throw new Error("Unexpected request");
    submitted(JSON.parse(String(opts.body)));
    return Response.json({ ...quote, paymentMethod: "cod", orderId: "test-order", status: "pending", guestTrackingKey: "a".repeat(48) });
  });
  const labels = { ...draft.labels, checkoutTitle: "Delivery options", checkoutNote: "Ships Friday",
    thankYou: "Made in our studio" };
  const context = {
    store: { ...store, id: "store" }, website: { ...draft, template: catalog[0], labels },
    products, root: "/s/field", basket: { requestId: "demo-order", lines: [item] },
    setQuantity: vi.fn(), replaceDesign: vi.fn(), mergeItems: vi.fn(), clear: vi.fn(),
  };
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={["/s/field/checkout"]}>
    <ShopProvider value={context}><GuestCheckout/></ShopProvider>
  </MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Cash on delivery")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: labels.checkoutTitle })).toBeInTheDocument();
  expect(screen.getByText(labels.checkoutNote)).toBeInTheDocument();
  for (const [label, value] of Object.entries({
    "Full name": "Test buyer", "Email address": "buyer@example.test", "Phone number": "9876543210",
    "Delivery address": "Park Road", City: "Chennai", State: "Tamil Nadu", "Postal code (PIN)": "600001",
  })) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Place order" }));
  expect(await screen.findByText(labels.thankYou)).toBeInTheDocument();
  expect(screen.getByText("#test-order")).toBeInTheDocument();
  const prompt = await screen.findByRole("dialog", {name:"Track your order"});
  expect(within(prompt).getByRole("button", {name:"Sign in to track"})).toBeInTheDocument();
  fireEvent.click(within(prompt).getByRole("button", {name:"Not now"}));
  expect(within(prompt).getByText(/you can’t track this order in My orders/)).toBeInTheDocument();
  fireEvent.click(within(prompt).getByRole("button", {name:"Continue as guest"}));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("link", {name:"Track order"})).toHaveAttribute("href", "/s/field/track/test-order#" + "a".repeat(48));
  expect(screen.getByRole("button", {name:"Sign in to track"})).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(submitted).toHaveBeenCalledTimes(1);
  const order = submitted.mock.calls[0][0];
  expect(order).toMatchObject({ requestId: "demo-order", quoteId: quote.quoteId, delivery: { city: "Chennai" } });
  expect(order.items).toEqual([line]);
  expect(order).not.toHaveProperty("labels");
  expect(context.clear).toHaveBeenCalledWith("demo-order");
});

it.each(catalog)("renders seller copy on every $id preview without submitting orders or fetching customer data", async template => {
  const labels = { ...draft.labels, catalogTitle: "Summer pieces", addToCart: "Add to bag", storyTitle: "Our beginnings",
    contactTitle: "Call our studio", faqTitle: "Useful answers", cartTitle: "Your pieces", checkoutNote: "Ships on Friday" };
  const policies = Object.fromEntries(pages.map(([key, , title]) =>
    [key, { enabled: true, heading: title, content: "Store policy for " + title }]));
  const shop = { store, products, website: { ...draft, labels, template, policies } };
  function page(name: CopyPage) {
    return <MemoryRouter><StoreFrame {...shop}><PagePreview {...shop} product={products[0]} page={name}/></StoreFrame></MemoryRouter>;
  }
  const view = render(page("home"));
  const content = view.container.querySelector(".sf-main")!;
  await waitFor(() => expect(content).toHaveTextContent("Studio edition"));
  for (const [key, expected] of Object.entries({
    products: labels.catalogTitle, product: labels.addToCart, about: labels.storyTitle,
    contact: labels.contactTitle, faq: labels.faqTitle, cart: labels.cartTitle,
    ...Object.fromEntries(pages.map(([, path, title]) => [path, "Store policy for " + title])),
    checkout: labels.checkoutNote,
  })) {
    view.rerender(page(key as CopyPage));
    expect(content).toHaveTextContent(expected);
  }
  expect(content.querySelector("form")).toBeNull();
  expect(screen.getByRole("button", { name: "Place order" })).toBeDisabled();
  expect(fetch).not.toHaveBeenCalled();
});

it("maps each Studio reference to one existing design with local demo products", () => {
  const studio = catalog.filter(t => studioDesign(t.id));
  expect(studio.map(t => [t.id, studioDesign(t.id)?.reference])).toEqual([
    ["relay", "wh-1026"], ["haven", "wh-1444"], ["filigree", "wh-1042"],
    ["confetti", "wh-1050"], ["pawprint", "wh-1398"], ["vista", "wh-1420"], ["halftone", "wh-1359"],
  ]);
  for (const template of studio) {
    const demo = sampleShop(template)!;
    expect(demo.website.template).toBe(template);
    for (const [key] of pages) expect(demo.website.policies?.[key]?.content).toBeTruthy();
    expect(demo.products.length).toBeGreaterThan(0);
    for (const product of demo.products) {
      expect(product.id).toMatch(/^sample-/);
      expect(product.images[0]).toMatch(/\.webp|^data:image/);
    }
  }
  expect(sampleShop(catalog[0])).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});

it("shows cumulative tier filters, preserves page edits across designs and sends revisions to draft and publish", async () => {
  const initial: SellerWebsite = {
    plan: "basic", templates: catalog.slice(0, 6), catalog, draft, usingFallback: false, revision: 0,
    publishedTemplate: "orbit", fonts: ["DM Sans"], lastPublishedAt: null,
    templateAccess: { free: ["orbit"], basic: ids.slice(0, 6), premium: ids },
  };
  const writes: { path: string; revision: number; draft: WebsiteDraft }[] = [];
  vi.mocked(fetch).mockImplementation(async (url, opts) => {
    const path = new URL(String(url), "https://store.example.test").pathname;
    if (path.endsWith("/products")) return Response.json(products);
    if (path.endsWith("/website")) return Response.json(initial);
    const payload = JSON.parse(String(opts?.body));
    writes.push({ path, ...payload });
    return Response.json({ ...initial, draft: payload.draft, revision: payload.revision + 1 });
  });
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><MemoryRouter><Routes>
    <Route element={<Outlet context={{ store }}/>}>
      <Route index element={<SellerWebsitePage/>}/>
    </Route>
  </Routes></MemoryRouter></QueryClientProvider>);
  const gallery = await screen.findByRole("region", { name: "Template gallery" });
  gallery.querySelector<HTMLElement>(".tg-row")!.scrollTo = vi.fn();
  fireEvent.click(within(gallery).getByRole("button", { name: "Studio" }));
  expect(within(gallery).getByRole("button", { name: "Preview Relay" })).toHaveAttribute("aria-haspopup", "dialog");
  expect(gallery.querySelectorAll("[data-design]")).toHaveLength(7);
  expect(within(gallery).getAllByRole("button", { name: "Use template" })).toHaveLength(3);
  expect(within(gallery).getAllByRole("link", { name: "Upgrade" })).toHaveLength(4);
  const search = within(gallery).getByRole("searchbox");
  fireEvent.change(search, { target: { value: "https://www.wix.com/website-template/view/html/wh-1420?originUrl=store" } });
  expect(gallery.querySelectorAll("[data-design]")).toHaveLength(1);
  expect(gallery.querySelector("[data-design]")).toHaveAttribute("data-design", "vista");
  for (const [name, count] of [["Free", 1], ["Basic", 6], ["Premium", 17]] as const) {
    const tab = within(gallery).getByRole("button", { name });
    fireEvent.click(tab);
    expect(gallery.querySelectorAll("[data-design]")).toHaveLength(count);
  }
  expect(within(gallery).getAllByRole("link", { name: "Upgrade" })).toHaveLength(11);
  fireEvent.click(screen.getByText("Page text & buttons"));
  fireEvent.change(screen.getByLabelText("Edit page"), { target: { value: "shipping-policy" } });
  expect(screen.getByRole("button", { name: "Edit policy title and content" })).toBeInTheDocument();
  expect(document.querySelector(".tg-preview .sf-main")).toHaveTextContent("Enable Shipping");
  fireEvent.change(screen.getByLabelText("Edit page"), { target: { value: "checkout" } });
  fireEvent.change(screen.getByLabelText("Checkout message"), { target: { value: "Delivered on Monday" } });
  fireEvent.click(within(gallery).getByRole("button", { name: "Relay" }));
  expect(screen.getByLabelText("Preview page")).toHaveValue("checkout");
  expect(document.querySelector(".tg-preview .sf-main")).toHaveTextContent("Delivered on Monday");
  expect(writes).toHaveLength(0);
  const toolbar = within(document.querySelector<HTMLElement>("[data-editor-toolbar]")!);
  fireEvent.click(toolbar.getByRole("button", { name: "Save draft" }));
  await screen.findByText("Draft saved privately");
  fireEvent.click(toolbar.getByRole("button", { name: "Publish" }));
  await screen.findByText("Published to your storefront");
  expect(writes.map(w => [w.path, w.revision])).toEqual([
    ["/api/seller/website/draft", 0], ["/api/seller/website/publish", 1],
  ]);
  for (const write of writes) {
    expect(write.draft.template).toBe("relay");
    expect(write.draft.hero.heading).toBe(draft.hero.heading);
    expect(JSON.stringify(write.draft)).not.toContain("sample-");
    expect(write.draft.labels.checkoutNote).toBe("Delivered on Monday");
  }
});
