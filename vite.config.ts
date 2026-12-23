import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { cpSync } from "node:fs";
import { componentTagger } from "lovable-tagger";
import { platformDocuments } from "./information/publicPages";

// Only the release branch's Vercel preview should use the isolated staging database.
const releasePreview =
  (process.env.VERCEL_ENV ?? process.env.VITE_VERCEL_ENV) === "preview" &&
  (process.env.VERCEL_GIT_COMMIT_REF ?? process.env.VITE_VERCEL_GIT_COMMIT_REF) === "codex/platform-release";

if (releasePreview) {
  process.env.VITE_BASE_URL = "https://inspire-server-staging-hjn5.onrender.com";
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), mode === "development" && componentTagger(), mode === "storefront" && platformDocuments(), mode === "storefront" && {
    name: "vercel-host",
    writeBundle({ dir }: { dir?: string }) {
      if (dir) cpSync(path.resolve(__dirname, mode + "-host"), dir, { recursive: true });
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
