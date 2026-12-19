import { describe, expect, it } from "vitest";
import { customStoreUrl, domainInput, shopPath, storeUrl } from "@/lib/domain";

describe("Premium store addresses", () => {
  const host = "shop.silk.in";
  const origin = "https://" + host;
  it("accepts a pasted homepage or hostname, without allowing URL components", () => {
    for (const value of [" HTTPS://Shop.Silk.in/ ", "http://shop.silk.in", host]) {
      expect(domainInput(value)).toBe(host);
    }
    for (const value of ["", "user@shop.silk.in", "shop.silk.in/path", "shop.silk.in?q=1",
      "shop.silk.in:443", "https://shop.silk.in#secret", "127.0.0.1", "//shop.silk.in"]) {
      expect(domainInput(value)).toBeNull();
    }
  });
  it("prefers the verified domain and falls back to the store's public link", () => {
    const store = { slug: "silk", publicUrl: "https://stores.vercel.app/s/silk" };
    expect(storeUrl(store)).toBe(store.publicUrl);
    expect(storeUrl({...store, customDomain:host})).toBe(origin);
  });
  it("copies the new platform link only for the old shared storefront", () => {
    const store = { slug: "techie", publicUrl: "https://inspire-storefronts.vercel.app/s/techie" };
    expect(storeUrl(store)).toBe("https://techvstore.vercel.app/s/techie");
    expect(storeUrl({...store, customDomain:host})).toBe(origin);
  });
  it("preserves public routes and filters without forwarding arbitrary query parameters", () => {
    for (const page of ["", "/products", "/products/abc123456789012345678901", "/cart", "/checkout", "/about", "/contact"]) {
      expect(customStoreUrl(host, "silk", "/s/silk" + page, "")).toBe(origin + (page || "/"));
    }
    expect(customStoreUrl(host, "silk", "/s/silk/products", "?search=gold&category=sale&token=private"))
      .toBe(origin + "/products?search=gold&category=sale");
    expect(shopPath("/s/silk/products", "/s/silk")).toBe("/products");
    expect(shopPath("/s/silky/products", "/s/silk")).toBe("/s/silky/products");
  });
  it("keeps platform sessions, cart recovery and other stores out of redirects", () => {
    for (const path of ["/s/silk/account", "/s/silk/continue-checkout", "/s/silky", "/s/silk//external.in", "/dashboard"]) {
      expect(customStoreUrl(host, "silk", path, "")).toBeNull();
    }
    for (const search of ["?resume=private", "?unsubscribe=1"]) {
      expect(customStoreUrl(host, "silk", "/s/silk/cart", search)).toBeNull();
    }
    for (const invalid of [undefined, "localhost", "stores.vercel.app", "shop.in@bad.in", "https://evil.in"]) {
      expect(customStoreUrl(invalid, "silk", "/s/silk", "")).toBeNull();
    }
  });
});
