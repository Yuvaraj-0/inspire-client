import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Connect, Plugin } from "vite";
import { informationPages, supportEmail } from "../src/lib/platformPages";

const site = "https://techvstore.vercel.app";
type Page = keyof typeof informationPages;
const pages = Object.keys(informationPages) as Page[];
const intros: Record<Page, string> = {
  about: "TechVStore gives independent sellers in India a place to build a storefront, share a link and manage orders.",
  contact: "Get help with a TechVStore account, a seller subscription or a purchase from an independent store.",
  terms: "These terms cover your use of TechVStore as a shopper or a seller. Each store is responsible for the products it sells.",
  privacy: "Learn what we collect, who receives it and how to manage your information as a shopper or seller.",
  refunds: "How to stop a seller subscription, report a billing issue or ask a store to cancel or refund an order.",
  shipping: "TechVStore subscriptions are delivered online. Each independent seller arranges delivery of the products you order.",
  "seller-agreement": "When you open a store on TechVStore, you manage your listings, customer relationships and fulfilment.",
};
const directory = resolve(__dirname);
const source = (file: string) => readFileSync(resolve(directory, file), "utf8");

export function publicDocument(page: Page) {
  const title = informationPages[page];
  const links = pages.map(slug =>
    `<a href="/${slug}"${slug === page ? ' aria-current="page"' : ""}>${informationPages[slug]}</a>`).join("\n");
  // All content comes from reviewed HTML files. No request data is interpolated.
  const body = source(page + ".html").replace(/\{\{email\}\}/g, supportEmail);
  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${title} | TechVStore</title>
  <meta name="description" content="${intros[page]}">
  <link rel="canonical" href="${site}/${page}">
  <link rel="icon" href="/techvstore.svg">
  <link rel="apple-touch-icon" href="/techvstore-touch.png">
  <meta property="og:image" content="${site}/techvstore-share.png">
  <meta name="twitter:image" content="${site}/techvstore-share.png">
  <link rel="stylesheet" href="/platform-info.css">
</head>
<body id="top">
  <a href="#main" class="skip">Skip to content</a>
  <header><div class="wrap">
    <a href="/" class="brand"><img src="/techvstore.svg" width="36" height="36" alt="">TechVStore</a>
    <nav aria-label="Main"><a href="/pricing">Pricing</a><a href="/signin">Store login</a><a class="cta" href="/signup">Start free</a></nav>
  </div></header>
  <main id="main">
    <div class="intro"><div class="wrap">
      <a href="/">Home</a> <span aria-hidden="true">/</span> ${title}
      <h1>${title}</h1>
      <p>${intros[page]}</p>
    </div></div>
    <div class="wrap layout">
      <article>${body}</article>
      <aside><nav aria-label="TechVStore information">
        <strong>Explore TechVStore</strong>
        ${links}
        <a href="/pricing">Plans and pricing</a>
      </nav></aside>
    </div>
  </main>
  <footer><div class="wrap"><a href="/">TechVStore</a><a href="mailto:${supportEmail}">${supportEmail}</a><a href="#top">Back to top ↑</a></div></footer>
</body>
</html>`;
}

// Public information should remain accessible during API outages and without JavaScript.
export function platformDocuments(): Plugin {
  const files = () => new Map<string, string | Buffer>([
    ...pages.map(page => [page + ".html", publicDocument(page)] as [string, string]),
    ["platform-info.css", source("pages.css")],
    ["platform-sans.woff2", readFileSync(resolve(directory, "../src/pages/landing/dm-sans.woff2"))],
  ]);
  const local: Connect.NextHandleFunction = (req, res, next) => {
    if (!["GET", "HEAD"].includes(req.method || "") ||
        !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || "")) return next();
    const path = req.url?.split("?")[0].slice(1).replace(/\/$/, "") || "";
    const name = pages.some(page => page === path) ? path + ".html" : path;
    if (!pages.some(page => page + ".html" === name) && !["platform-info.css", "platform-sans.woff2"].includes(name)) return next();
    res.setHeader("Content-Type", name.endsWith(".css") ? "text/css" :
      name.endsWith(".woff2") ? "font/woff2" : "text/html; charset=utf-8");
    res.end(files().get(name));
  };
  return {
    name: "platform-information",
    configureServer(server) { server.middlewares.use(local); },
    configurePreviewServer(server) { server.middlewares.use(local); },
    generateBundle() {
      for (const [fileName, source] of files()) this.emitFile({ type: "asset", fileName, source });
    },
  };
}
