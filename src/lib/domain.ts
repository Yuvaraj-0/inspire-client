// Keep platform pages on explicit platform hosts. Everything else must resolve to one store.
export function sellerHost(host: string, platforms = import.meta.env.VITE_PLATFORM_DOMAINS || "") {
  const known = ["localhost", "127.0.0.1", "[::1]", ...platforms.toLowerCase().split(",").map((s: string) => s.trim())];
  return !known.includes(host) && !host.endsWith(".vercel.app") && !host.endsWith(".onrender.com") && !/^\d+(\.\d+){3}$/.test(host);
}
export const customHost = sellerHost(window.location.hostname);
export function shopPath(path: string, root: string) {
  if (path === root) return "/";
  if (!path.startsWith(root + "/")) return path;
  return "/" + path.slice(root.length + 1).replace(/^\/+/, "");
}
