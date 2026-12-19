const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

// A test-only stylesheet. No theme overrides are shipped to shoppers.
const neutral = `
:is(.sf,.sf-drawer) {
 --ink:#111!important;--paper:#fff!important;--brand:#111!important;--tint:#eee!important;
 --on-brand:white!important;--on-tint:#111!important;--soft:#eee!important;
 --font-heading:Arial!important;--font-body:Arial!important;
}
:is(.sf,.sf-drawer), :is(.sf,.sf-drawer) *,
:is(.sf,.sf-drawer) *::before,:is(.sf,.sf-drawer) *::after {
 font-family:Arial,sans-serif!important;box-shadow:none!important;text-shadow:none!important;
 background-image:none!important;filter:none!important;backdrop-filter:none!important;
 border-radius:0!important;clip-path:none!important;mask-image:none!important;
 animation:none!important;transition:none!important;color:#111!important;
}
:is(.sf,.sf-drawer) :is(img,svg){filter:grayscale(1)!important}
:is(.sf,.sf-drawer) :is(.sf-copy,.sf-notice,.sf-header,.sf-actions,.sf-brand,.sf-footer,.sf-price,.sf-spot-controls,.sf-buy,.sf-summary,.sf-photo-nav,.sf-search-hit,.sf-caption,button,a:not(.sf-item)){
 background-color:#fff!important;
}
.sf .sf-hero::after,.sf .sf-cover::after,.sf .sf-hero::before,.sf .sf-cover::before {display:none!important}
.sf .sf-hero img {opacity:1!important}
.sf .sf-cover,.sf .sf-image{background-color:#eee!important}
.sf [style*="background-color"]{background-color:#eee!important}
.sf :is(.sf-button,.sf-add,.sf-checkout-actions a:first-child){background:#111!important;color:white!important}
.sf-drawer[data-template],.sf-drawer[data-template] a,.sf .ec-deck,.sf .sf-spotlight,.sf .sf-facts span,.sf .sf-categories,.sf .sf-bag li,.sf .sf-checkout-actions,.sf .sf-buy select,.sf .nx-board,.sf .te-paper,.sf .ve-total{background:#fff!important}
.sf .sf-inset+svg,.sf [aria-hidden="true"].bl-flower{visibility:hidden}
`;

// Measure hierarchy, reading order and grid spans without relying on class names
// as the distinguishing signal. Screenshots still need visual review.
function inspect(view) {
  const find = (q) => document.querySelector(q);
  const tree = (node, depth = 5, skipGallery = false) => {
    if (!node || !node.getClientRects().length || ["svg", "path", "SOURCE"].includes(node.tagName)) return "";
    if (skipGallery && node.matches(".sf-gallery")) return "gallery";
    const children = depth
      ? Array.from(node.children, (child) => tree(child, depth - 1, skipGallery)).filter(Boolean)
      : [];
    return node.tagName + (children.length ? "(" + children.join(",") + ")" : "");
  };
  const shape = (q) => tree(find(q));
  if (view === "menu") return { mobile: shape(".sf-drawer") };
  if (view === "cart") return { cart: shape(".sf-cart-view") };
  if (view === "product") return { gallery: shape(".sf-gallery"), purchase: tree(find(".sf-product"), 6, true) };
  if (view === "listing") {
    const grid = find(".sf-grid").getBoundingClientRect();
    const spans = Array.from(document.querySelectorAll(".sf-grid .sf-cell"), (cell) => {
      const box = cell.getBoundingClientRect();
      return [Math.round((12 * (box.left - grid.left)) / grid.width), Math.round((12 * box.width) / grid.width)];
    });
    return { grid: JSON.stringify(spans), card: shape(".sf-cell") };
  }
  if (view === "home") {
    const order = Array.from(
      find(".sf-main").children,
      (node) =>
        [".sf-hero", ".sf-categories", ".sf-feature", ".sf-grid", ".sf-slider", ".sf-story", ".sf-spotlight"]
          .filter((q) => node.matches(q) || node.querySelector(q))
          .join("+") || node.tagName,
    );
    return {
      header: shape(".sf-header"),
      nav:
        shape(".sf-header nav") +
        "|" +
        shape(".sf-header details") +
        "|" +
        shape(".sf-header .bl-dock") +
        "|" +
        (find(".sf-actions a")?.getAttribute("aria-haspopup") || "direct"),
      hero: shape(".sf-hero"),
      sequence: order.join(","),
      categories: shape(".sf-main .sf-categories") || shape(".sf-directory"),
      footer: shape(".sf-footer"),
    };
  }
}
module.exports = function comparison(page) {
  const rows = {};
  const folder = process.env.STYLE_CAPTURE;
  async function capture(id, view, width, common = false) {
    if (!folder && common) return;
    if (!folder && width === 390 && view !== "menu") return;
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      for (const img of document.images) img.loading = "eager";
      await Promise.all(Array.from(document.images, (i) => i.decode()));
      await document.fonts.ready;
    });
    // Expand the screenshot surface ourselves. Some Chromium builds repeat the
    // first viewport when compositing a long fullPage capture. Preserve the
    // original hero and photo heights while expanding the capture surface.
    async function save(mode) {
      const viewport = page.viewportSize();
      const anchor = await page.evaluate(() => {
        if (document.querySelector(".sf-drawer")) return "";
        return [".sf-hero", ".vista-stage", ".sf-hero .sf-cover", ".sf-product .sf-photo", ".lu-scene .sf-feature"]
          .map((q) => {
            const el = document.querySelector(q);
            return el
              ? q + "{height:" + el.getBoundingClientRect().height + "px!important;min-height:0!important}"
              : "";
          })
          .join("");
      });
      const freeze = await page.addStyleTag({
        content:
          anchor +
          ".sf{min-height:" +
          viewport.height +
          "px!important}" +
          ".sf .sf-header .bl-dock{bottom:auto!important;top:" +
          (viewport.height - 72) +
          "px!important}" +
          ".sf .ma-strip .sf-thumbs{max-height:" +
          Math.round(viewport.height * 0.47) +
          "px!important}",
      });
      try {
        let clip;
        if (view !== "menu") {
          const height = await page.evaluate(() => document.documentElement.scrollHeight);
          // Leave room for the browser's bottom inset outside the image.
          await page.setViewportSize({ width, height: height + 240 });
          clip = { x: 0, y: 0, width, height };
        }
        await page.screenshot({
          clip,
          path: path.join(folder, [id, view, width, mode].join("-") + ".jpg"),
          quality: 86,
          animations: "disabled",
        });
      } finally {
        await page.setViewportSize(viewport);
        await freeze.evaluate((el) => el.remove());
      }
    }
    if (common) {
      if (folder) await save("common");
      return;
    }
    if (folder) await save("theme");
    const style = await page.addStyleTag({ content: neutral });
    try {
      if (width === 1440 || view === "menu") {
        rows[id] ??= {};
        Object.assign(rows[id], await page.evaluate(inspect, view));
      }
      if (folder) await save("neutral");
    } finally {
      await style.evaluate((node) => node.remove());
    }
  }
  function compare() {
    const pairs = [];
    const ids = Object.keys(rows);
    assert.equal(ids.length, 17);
    for (const [index, id] of ids.entries()) {
      assert.equal(Object.keys(rows[id]).length, 12);
      for (const other of ids.slice(index + 1)) {
        const differences = Object.keys(rows[id]).filter((key) => rows[id][key] !== rows[other][key]);
        pairs.push({ id, other, differences });
      }
    }
    if (folder) fs.writeFileSync(path.join(folder, "structure.json"), JSON.stringify({ rows, pairs }, null, 2));
    assert.equal(pairs.length, ids.length * (ids.length - 1) / 2);
    for (const { id, other, differences } of pairs)
      assert.ok(differences.length >= 8, id + " / " + other + ": " + differences.join(", "));
    console.log(
      "PASS", pairs.length, "layout comparisons, minimum",
      Math.min(...pairs.map((p) => p.differences.length)),
      "different structural signals",
    );
  }
  return { capture, compare };
};
