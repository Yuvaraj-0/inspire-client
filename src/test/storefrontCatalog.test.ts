import { describe, expect, it } from "vitest";
import { customStoreUrl } from "@/lib/domain";
import { displayLimit, matchesOptions } from "@/pages/storefront/catalog";

const p = {
  id: "product",
  name: "Jacket",
  description: "",
  images: [],
  category: "denim",
  basePrice: 900,
  variants: [
    {
      color: "Navy",
      colorHex: "",
      images: [],
      sizes: [
        { size: "L", price: 1200, stock: 0 },
        { size: "M", price: 1300, stock: 2 },
      ],
    },
    { color: "Blue", colorHex: "", images: [], sizes: [{ size: "L", price: 1500, stock: 1 }] },
  ],
};
describe("Storefront browsing", () => {
  it("requires a single color and size to satisfy every active constraint", () => {
    const check = (query: string) => matchesOptions(p, new URLSearchParams(query), undefined);
    expect(check("size=L&stock=1&color=Navy")).toBe(false);
    expect(check("size=L&stock=1&color=Blue&max=1300")).toBe(false);
    expect(check("size=L&stock=1&min=1500&max=1500")).toBe(true);
    expect(check("rating=4")).toBe(false);
    expect(matchesOptions({ ...p, variants: [] }, new URLSearchParams("max=900&stock=1"), undefined)).toBe(
      true,
    );
  });
  it("keeps catalog selection and drops private arguments on mapped domains", () => {
    expect(
      customStoreUrl("shop.silk.in", "silk", "/s/silk/products", "?color=Blue&min=20&sort=up&token=x"),
    ).toBe("https://shop.silk.in/products?sort=up&color=Blue&min=20");
    expect(customStoreUrl("shop.silk.in", "silk", "/s/silk/terms", "")).toBe("https://shop.silk.in/terms");
  });
  it("defaults to a page of 24 and rejects invalid counts", () => {
    for (const n of ["-1", "0", "NaN", "4.2", ""])
      expect(displayLimit(new URLSearchParams("limit=" + n))).toBe(24);
    expect(displayLimit(new URLSearchParams("limit=48"))).toBe(48);
  });
});
