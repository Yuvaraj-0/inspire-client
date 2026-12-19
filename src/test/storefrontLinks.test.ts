import { expect, it } from "vitest";
import type { PublicWebsite } from "@/services/api";
import { destinationResolver } from "@/lib/storefrontLinks";

it("uses only current shop destinations after catalogue or page changes", () => {
  const disabled = { faq: { enabled: false, items: [] } } as PublicWebsite;
  const resolve = destinationResolver([{ id: "one", category: "home goods" }], disabled);
  expect(resolve("/products/one")).toBe("/products/one");
  expect(resolve("/products/other")).toBe("");
  expect(resolve("/products?category=home%20goods")).toBe("/products?category=home%20goods");
  expect(resolve("/products?category=missing")).toBe("");
  for (const url of ["/contact", "/about", "/faq", "/privacy-policy"]) expect(resolve(url)).toBe("");
  for (const url of ["/products", "/cart", "/"]) expect(resolve(url)).toBe(url);
});
