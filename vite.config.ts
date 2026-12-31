import { defineConfig, type ResolvedConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createHash } from "node:crypto";
import { appendFileSync, cpSync, writeFileSync } from "node:fs";
import { componentTagger } from "lovable-tagger";
import { platformDocuments } from "./information/publicPages";

// Only the release branch's Vercel preview should use the isolated staging database.
const releasePreview =
  (process.env.VERCEL_ENV ?? process.env.VITE_VERCEL_ENV) === "preview" &&
  (process.env.VERCEL_GIT_COMMIT_REF ?? process.env.VITE_VERCEL_GIT_COMMIT_REF) === "codex/platform-release";

if (releasePreview) {
  process.env.VITE_BASE_URL = "https://inspire-server-staging-hjn5.onrender.com";
}

let storefrontOrigin: string | undefined;

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), {
    name: "seller-worker-revision",
    // A changed bundle triggers a worker update even if the worker logic is unchanged.
    writeBundle({ dir }: { dir?: string }, bundle: Record<string, unknown>) {
      if (!dir) return;
      const revision = createHash("sha256").update(Object.keys(bundle).sort().join("\n")).digest("hex");
      appendFileSync(path.join(dir, "seller-sw.js"), "\n// Build " + revision + "\n");
    },
  }, mode === "development" && componentTagger(), mode === "storefront" && platformDocuments(), mode === "storefront" && {
    name: "vercel-host",
    configResolved(config: ResolvedConfig) {
      storefrontOrigin = config.env.VITE_BASE_URL;
    },
    writeBundle({ dir }: { dir?: string }) {
      if (!dir) return;
      cpSync(path.resolve(__dirname, mode + "-host"), dir, { recursive: true });
      // The proxy handles seller login and public pricing. Use the same trusted
      // HTTPS origin as browser billing, never a request parameter or Host header.
      if (storefrontOrigin) {
        const api = new URL(storefrontOrigin);
        const local = ["localhost", "127.0.0.1", "[::1]"].includes(api.hostname);
        if (api.origin !== storefrontOrigin || (api.protocol !== "https:" && !(local && api.protocol === "http:")))
          throw new Error("VITE_BASE_URL must be an HTTPS API origin without a path");
        if (!local) writeFileSync(path.join(dir, "apiOrigin.js"), "export default " + JSON.stringify(api.origin) + ";\n");
      }
    },
  }, mode === "storefront" && {
    name: "public-storefront",
    transformIndexHtml: {
      order: "pre" as const,
      handler: (html: string) => html.replace("/src/main.tsx", "/src/storefront.tsx"),
    },
  }].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime"],
  },
}));
