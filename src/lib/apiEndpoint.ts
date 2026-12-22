const base = import.meta.env.VITE_BASE_URL || "http://localhost:3001";

// Google starts on Render, where its callback needs the OAuth state cookie.
// Only the storefront build on the dedicated platform hostname uses this route.
export function apiEndpoint(path: string) {
  if (import.meta.env.MODE === "dashboard" && path === "/auth/google") {
    return "https://inspire-server-staging-hjn5.onrender.com" + path;
  }
  if (import.meta.env.MODE === "storefront" && window.location.origin === "https://techvstore.vercel.app" &&
      (path === "/api/billing/plans" || path.startsWith("/api/public/") || path.startsWith("/auth/")) && path !== "/auth/google") {
    return "/api/storefront?path=" + encodeURIComponent(path);
  }
  return base + path;
}
