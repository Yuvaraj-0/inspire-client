const base = import.meta.env.VITE_BASE_URL || "http://localhost:3001";

// Google starts on Render, where its callback needs the OAuth state cookie.
// Private dashboard requests go straight to the API with its configured CORS origin.
export function apiEndpoint(path: string) {
  if (import.meta.env.MODE === "storefront" && window.location.origin === "https://techvstore.vercel.app" &&
      (path === "/api/billing/plans" || path.startsWith("/api/public/") || path.startsWith("/auth/")) && path !== "/auth/google") {
    return "/api/storefront?path=" + encodeURIComponent(path);
  }
  return base + path;
}
