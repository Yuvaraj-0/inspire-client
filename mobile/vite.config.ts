import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { resolve } from "node:path";
import tailwind from "tailwindcss";
import autoprefixer from "autoprefixer";
import theme from "../tailwind.config";

const api = new URL(process.env.SELLER_API_URL || "https://inspire-server-staging-hjn5.onrender.com");
if (api.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(api.hostname))
  throw new Error("Use an HTTPS seller API");

export default defineConfig({
  publicDir: "../public",
  plugins: [react()],
  resolve: { alias: { "@": resolve("../src") }, dedupe: ["react", "react-dom"] },
  define: { "import.meta.env.VITE_BASE_URL": JSON.stringify(api.origin) },
  css: { postcss: { plugins: [
    { postcssPlugin:"offline-fonts", AtRule: { import(rule) {
      if (rule.params.includes("fonts.googleapis.com/")) rule.remove();
    } } },
    tailwind({ ...theme, content: ["../src/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"] }),
    autoprefixer(),
  ] } },
  build: { target: ["es2020", "ios15", "chrome89"] },
});
