import type { ApiProduct, PublicWebsite } from "@/services/api";

export function matchesOptions(p: ApiProduct, params: URLSearchParams, ratings: PublicWebsite["ratings"]) {
  const size = params.get("size"),
    color = params.get("color");
  const min = Number(params.get("min") || 0),
    max = Number(params.get("max") || Infinity);
  if ((ratings?.[p.id]?.average || 0) < Number(params.get("rating") || 0)) return false;
  if (!p.variants.length) return !size && !color && p.basePrice >= min && p.basePrice <= max;
  return p.variants.some(
    (v) =>
      (!color || v.color === color) &&
      v.sizes.some(
        (s) =>
          (!size || s.size === size) &&
          (!params.has("stock") || s.stock > 0) &&
          s.price >= min &&
          s.price <= max,
      ),
  );
}

export function displayLimit(params: URLSearchParams) {
  const n = Number(params.get("limit"));
  return Number.isSafeInteger(n) && n > 0 ? n : 24;
}
