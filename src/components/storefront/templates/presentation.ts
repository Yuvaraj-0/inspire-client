import type { HomeProps } from "./registry";
import type { CSSProperties } from "react";
import type { ApiProduct, PublicWebsite } from "@/services/api";
export const money = (value: number) => value.toLocaleString("en-IN", { style: "currency", currency: "INR" });

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function readable(background: string, preferred?: string) {
  const a = luminance(background) + 0.05,
    b = preferred ? luminance(preferred) + 0.05 : a;
  return Math.max(a, b) / Math.min(a, b) >= 4.5 ? preferred : a > 0.229 ? "#000000" : "#ffffff";
}
export function themeStyle({ branding: b, template: t }: PublicWebsite) {
  const primary = b.primaryColor || t.primaryColor;
  const background = b.backgroundColor || t.backgroundColor;
  const font = (name: string) => name + (name === "Playfair Display" ? ", Georgia, serif" : ", Arial, sans-serif");
  return {
    "--ink": readable(background, b.textColor || t.textColor),
    "--paper": background,
    "--brand": primary,
    "--on-brand": readable(primary),
    "--tint": b.secondaryColor || t.secondaryColor,
    "--on-tint": readable(b.secondaryColor || t.secondaryColor, b.textColor || t.textColor),
    "--font-heading": font(b.headingFont || t.headingFont),
    "--font-body": font(b.bodyFont || t.bodyFont),
  } as CSSProperties;
}

export function priceOf(product: ApiProduct) {
  const prices = product.variants.flatMap((v) => v.sizes.map((s) => s.price));
  return { from: prices.length > 1, amount: prices.length ? Math.min(...prices) : product.basePrice };
}
export const minimum = (p: ApiProduct) => priceOf(p).amount;
export const imageOf = (p: ApiProduct) => p.images[0] || p.variants.find((v) => v.images.length)?.images[0];

export function numberOf(i: number) {
  return String(i + 1).padStart(2, "0");
}

export function featuredShop(shop: HomeProps) {
  const ids = shop.website.homepage?.featuredProductIds;
  if (!ids?.length) return shop;
  const items = new Map(shop.products.map(p => [p.id,p]));
  const products = ids.flatMap(id => items.get(id) || []);
  return products.length ? { ...shop, products } : shop;
}

// A chosen hero item never changes the order of the catalogue or the arrivals rail.
export function firstPick(shop: HomeProps) {
  const id = shop.website.homepage?.spotlightId;
  return shop.products.find((p) => p.id === id) ?? featuredShop(shop).products[0];
}
export function spotlight(shop: HomeProps) {
  const item = firstPick(shop);
  return item ? { ...shop, products: [item, ...shop.products.filter((p) => p.id !== item.id)] } : shop;
}
