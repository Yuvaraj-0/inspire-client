import { readable } from "./presentation";

// One identity across the editor, storefront and tab, even before a logo is uploaded.
export function storeMonogram(name: string, primary: string) {
  const background = /^#[0-9a-f]{6}$/i.test(primary) ? primary : "#473ada";
  const ink = readable(background);
  const initial = name.toUpperCase().match(/[\p{L}\p{N}]/u)?.[0] ?? "✦";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="18" fill="${background}"/>
    <path fill="${ink}" fill-opacity=".14" d="M0 46Q18 24 64 18V46Q64 64 46 64H18Q0 64 0 46"/>
    <text x="30" y="49" text-anchor="middle" fill="${ink}" font-family="Arial,sans-serif" font-weight="700" font-size="45">${initial}</text>
    <path fill="${ink}" d="M49 6Q50 15 58 16Q50 17 49 26Q48 17 40 16Q48 15 49 6"/>
  </svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
