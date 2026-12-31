import { sellerApp } from "./sellerApp";
// Keep platform pages on explicit platform hosts. Everything else must resolve to one store.
export function sellerHost(host: string, platforms = import.meta.env.VITE_PLATFORM_DOMAINS || "") {
  const known = ["localhost", "127.0.0.1", "[::1]", ...platforms.toLowerCase().split(",").map((s: string) => s.trim())];
  return !known.includes(host) && !host.endsWith(".vercel.app") && !host.endsWith(".onrender.com") && !/^\d+(\.\d+){3}$/.test(host);
}
export const customHost = sellerHost(window.location.hostname);

export function storeUrl(store: {slug: string; customDomain?: string; publicUrl?: string}) {
  if (store.customDomain) return "https://" + store.customDomain;
  if (store.publicUrl === "https://inspire-storefronts.vercel.app/s/" + store.slug) {
    return "https://techvstore.vercel.app/s/" + store.slug;
  }
  return store.publicUrl || new URL("/s/" + store.slug, sellerApp?.site || window.location.origin).href;
}

export function domainInput(value: string) {
  const host = value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");
  return host.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
    ? host : null;
}

export function shopPath(path: string, root: string) {
  if (path === root) return "/";
  if (!path.startsWith(root + "/")) return path;
  return "/" + path.slice(root.length + 1).replace(/^\/+/, "");
}

// Only the API's verified hostname may choose a destination. Account, recovery and
// payment handoffs stay on the platform. Never forward arbitrary queries or fragments.
export function customStoreUrl(host: string | undefined, slug: string, path: string, search: string) {
  if (!host || domainInput(host) !== host || !sellerHost(host)) return null;
  const root = "/s/" + slug;
  if (path !== root && !path.startsWith(root + "/")) return null;
  const page = shopPath(path, root);
  if (!/^\/(?:products(?:\/[a-f0-9]{24})?|about|contact|faq|shipping-policy|return-policy|privacy-policy|terms|cart|checkout)?\/?$/i.test(page)) return null;
  const query = new URLSearchParams(search);
  if (query.has("resume") || query.has("unsubscribe")) return null;
  const target = new URL("https://" + host);
  if (page === "/checkout" && query.get("via") === "whatsapp") target.searchParams.set("via", "whatsapp");
  target.pathname = page;
  for (const key of ["search", "category", "sort", "size", "color", "min", "max", "stock", "rating", "layout", "limit"]) {
    const value = query.get(key);
    if (value !== null) target.searchParams.set(key, value);
  }
  return target.href;
}
