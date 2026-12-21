const assert = require("node:assert/strict");
const { expect } = require("@playwright/test");
const { randomUUID } = require("node:crypto");
const path = require("node:path");

module.exports = async ({ api, web, call, newContext, viewport, mongoose }) => {
  const email = "patterns@example.test",
    password = randomUUID();
  const { token } = await call("/auth/register", null, { email, password });
  await call("/api/store", token, { name: "Indigo Works", slug: "indigo-works" });
  const store = await call("/api/store/me", token);
  const storeId = new mongoose.Types.ObjectId(store._id);
  const source = "https://templates.example.test/";
  const jpg = (file) => source + file + ".jpg";
  const photos = [
    ["Field Jacket", "jackets", "product-jacket-1"],
    ["Washed Denim", "denim", "product-jeans-1"],
    ["Studio Shirt", "shirts", "product-shirt"],
    ["Relaxed Shorts", "shorts", "product-shorts"],
    ["Boxy Tee", "tees", "category-tshirts"],
    ["Zip Hoodie", "hoodies", "category-hoodies"],
  ];
  const db = mongoose.connection;
  await db.collection("stores").updateOne({ _id: storeId }, { $set: { logo: source + "logo.svg" } });
  await db.collection("products").insertMany(
    photos.map(([name, category, img], i) => ({
      name,
      category,
      storeId,
      createdAt: new Date(Date.now() - i * 1000),
      description: "Everyday essentials in soft cotton.",
      basePrice: 1890 + i * 100,
      images: [jpg(img), jpg("showcase-men")],
      variants: i
        ? []
        : [
            {
              color: "Indigo",
              colorHex: "#25366A",
              images: [],
              sizes: [{ size: "M", stock: 6, price: 1890 }],
            },
            {
              color: "Navy",
              colorHex: "#08204D",
              images: [jpg("showcase-men")],
              sizes: [{ size: "L", stock: 5, price: 2090 }],
            },
          ],
    })),
  );
  const desktop = jpg("contact-bg"),
    mobile = jpg("hero-walking");
  await db
    .collection("websiteassets")
    .insertMany([desktop, mobile].map((url) => ({ storeId, url, publicId: randomUUID() })));
  const heading = "Made to move";
  const initial = await call("/api/seller/website/publish", token, {
    revision: 0,
    draft: {
      hero: {
        heading,
        subheading: "Relaxed layers and everyday denim for life in the city.",
        buttonText: "Shop the edit",
        desktopImage: desktop,
        mobileImage: mobile,
      },
      announcement: { enabled: true, text: "Complimentary delivery on orders over ₹2,000" },
      about: {
        enabled: true,
        heading: "Inside Indigo",
        description:
          "Our collection starts with the familiar feel of worn-in denim. Discover the people and places behind each piece.",
      },
      contact: { enabled: true, email: "studio@example.test" },
    },
  });
  const context = await newContext({ viewport, reducedMotion: "reduce" });
  const errors = [];
  context.on("page", (tab) => tab.on("pageerror", (e) => errors.push(e.message)));
  const validFiles = new Set(
    ["showcase-men", "contact-bg", "hero-walking", ...photos.map((p) => p[2])].map((f) => f + ".jpg"),
  );
  await context.route(source + "**", (route) => {
    const file = route.request().url().slice(source.length);
    if (file === "logo.svg")
      return route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="24" fill="#202f47"/><path d="M11 29L19 13M18 34L29 12M28 34L37 16" stroke="#fff" stroke-width="5"/></svg>',
      });
    assert.ok(validFiles.has(file));
    return route.fulfill({ path: path.resolve(__dirname, "../../src/assets", file) });
  });
  const editor = await context.newPage(),
    shop = await context.newPage();
  for (const tab of [editor, shop]) tab.setDefaultTimeout(6500);
  const btn = (name, page = editor) => page.getByRole("button", { name, exact: true });
  const live = async () => call("/api/public/indigo-works/website");
  const card = (id) => editor.locator('[data-design="' + id + '"]');
  const checkWidth = async (page, label) => {
    const issues = await page.evaluate(() => {
      const html = document.documentElement;
      const failures = html.scrollWidth > innerWidth ? ["page " + html.scrollWidth] : [];
      for (const el of document.querySelectorAll(
        ".sf-copy h1,.sf-copy p,.sf-row h2,.sf-item h3,.sf-head,.sf-footer,.sf-product,.sf-bag,.sf-cart-view,.sf-add,.sf-quantity,.sf-buy h1,.co-wrap,.tg-market",
      )) {
        if (el.scrollWidth > el.clientWidth + 2)
          failures.push(el.tagName + "." + el.className + " " + el.scrollWidth + "/" + el.clientWidth);
      }
      for (const header of document.querySelectorAll(".sf-head")) {
        for (const label of header.querySelectorAll('nav[aria-label="Store navigation"] a')) {
          const range = document.createRange();
          range.selectNodeContents(label);
          if (range.getClientRects().length > 1) failures.push("split navigation label " + label.textContent);
        }
        const nav = Array.from(
          header.querySelectorAll(
            ":scope>:is(nav,.sf-brand,.sf-actions,.sf-menu,.ve-track,.pr-contents,.ec-links)",
          ),
        )
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width > 0)
          .sort((a, b) => a.left - b.left);
        for (let i = 1; i < nav.length; i++)
          if (
            nav
              .slice(0, i)
              .some(
                (prev) =>
                  nav[i].left < prev.right - 1 &&
                  nav[i].top < prev.bottom - 1 &&
                  prev.top < nav[i].bottom - 1,
              )
          )
            failures.push("overlapping navigation");
      }
      return failures;
    });
    assert.deepEqual(issues, [], label + " " + issues.join(", "));
  };
  if (process.env.LAYOUTS_ONLY === "1") {
    await call("/api/billing/development-plan", token, { plan: "premium" });
    const folder = process.env.STYLE_CAPTURE;
    const visual = require("./template-comparison.cjs")(shop);
    let revision = initial.revision;
    const failures = [];
    for (const { id } of initial.catalog) {
      const hero = {
        heading,
        buttonText: "Shop the edit",
        subheading: "Relaxed layers and everyday denim for life in the city.",
      };
      await call("/api/seller/website/publish", token, {
        revision: revision++,
        draft: { template: id, hero },
      });
      const open = async () => {
        await shop.goto(web + "/s/indigo-works");
        await shop.locator(".sf-copy h1").waitFor();
      };
      await open();
      for (const width of [390, 1440]) {
        await shop.setViewportSize({ width, height: width === 390 ? 844 : 960 });
        await shop.waitForFunction(
          (src) => {
            const image = document.querySelector(".sf-cover img");
            return image?.currentSrc === src && image.complete && image.naturalWidth > 0;
          },
          width === 390 ? mobile : desktop,
        );
        if (folder) await visual.capture(id, "home", width);
      }
      await call("/api/seller/website/publish", token, {
        revision: revision++,
        draft: {
          hero: {
            heading: "LongLabel".repeat(16),
            subheading: "Text ".repeat(60),
            buttonText: "Collection".repeat(5),
          },
        },
      });
      await open();
      for (const width of [320, 390, 768, 1024, 1440]) {
        await shop.setViewportSize({ width, height: width === 320 ? 568 : 844 });
        try {
          await checkWidth(shop, id + " long " + width);
        } catch (err) {
          failures.push(err.message.split("\n")[0]);
        }
      }
      await call("/api/seller/website/publish", token, {
        revision: revision++,
        draft: {
          hero: {
            heading: "புதிய வரவுகள் ".repeat(8),
            subheading: "எங்களின் புதிய தொகுப்பைப் பாருங்கள். ".repeat(8),
            buttonText: "கடையைப் பாருங்கள்",
          },
        },
      });
      await open();
      for (const width of [320, 768, 1440]) {
        await shop.setViewportSize({ width, height: 844 });
        await checkWidth(shop, id + " Tamil " + width);
      }
      console.log("Compared", id);
    }
    if (failures.length) console.log(failures.join("\n"));
    assert.equal(failures.length, 0);
    assert.deepEqual(errors, []);
    return;
  }
  async function capture(page, name, fullPage = false) {
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        path: path.join(process.env.STYLE_CAPTURE, name + ".jpg"),
        quality: 87,
        animations: "disabled",
        fullPage,
      });
  }
  await editor.goto(web + "/dashboard/website");
  await editor.locator("input[type=email]").fill(email);
  await editor.locator("input[type=password]").fill(password);
  await btn("Sign In").click();
  await btn("Orbit").waitFor();
  const checkAccess = async (count) => {
    assert.equal(await editor.locator("[data-design]").count(), 17);
    assert.equal(await editor.locator("[data-design] .tg-buttons button.tg-primary").count(), count);
  };
  await checkAccess(1);
  const studio = ["relay", "haven", "filigree", "confetti", "pawprint", "vista", "halftone"];
  const checkStudio = async (included) => {
    await btn("Studio").click();
    await editor.locator(".tg-studio-grid").waitFor();
    assert.deepEqual(await editor.locator("[data-design]").evaluateAll(cards => cards.map(c => c.dataset.design)), studio);
    assert.equal(await editor.locator("[data-design] .tg-buttons button.tg-primary").count(), included);
  };
  await checkStudio(0);
  const demo = editor.getByRole("dialog");
  await btn("View demo", card("relay")).click();
  await expect(demo.locator(".sf-copy h1")).toHaveText("Turn up the everyday");
  assert.equal(await btn("Apply template", demo).count(), 0);
  await btn("My store", demo).click();
  await expect(demo.locator(".sf-copy h1")).toHaveText(heading);
  await btn("Close demo", demo).click();
  await btn("Free").click();
  assert.equal(await editor.locator("[data-design]").count(), 1);
  await btn("Basic").click();
  assert.deepEqual(await editor.locator("[data-design]").evaluateAll(cards => cards.map(c => c.dataset.design)),
    ["orbit", "eclipse", "prism", "relay", "haven", "filigree"]);
  assert.equal(await editor.getByRole("link", { name: "Upgrade", exact: true }).count(), 5);
  await btn("Premium").click();
  await checkAccess(1);
  await editor.getByLabel("Search templates").fill("lumiere");
  assert.equal(await editor.locator("[data-design]").count(), 1);
  await editor.getByLabel("Headline").fill("Private changes");
  const previewWrites = [];
  editor.on("request", (r) => {
    if (r.url().startsWith(api) && ["POST", "PUT", "DELETE", "PATCH"].includes(r.method()))
      previewWrites.push(new URL(r.url()).pathname);
  });
  await btn("View demo", card("lumiere")).click();
  const modal = editor.getByRole("dialog");
  await modal.locator(".sf-copy h1", { hasText: "Private changes" }).waitFor();
  assert.equal(await btn("Apply template", modal).count(), 0);
  assert.equal(await modal.getByRole("link", { name: "View plans" }).getAttribute("target"), "_blank");
  for (const [page, selector] of [
    ["products", ".sf-catalog"], ["product", ".sf-add"], ["cart", ".sf-cart-wrap"],
    ["checkout", ".co-page"], ["home", ".sf-copy"],
  ]) {
    await modal.getByLabel("Preview page").selectOption(page);
    await modal.locator(selector).first().waitFor();
  }
  for (const [device, size] of [
    ["Mobile", 390],
    ["Tablet", 768],
    ["Desktop", 1200],
  ]) {
    await btn(device + " preview", modal).click();
    assert.equal(await modal.locator(".tg-window").evaluate((e) => e.offsetWidth), size);
    assert.ok(await modal.locator(".tg-window").evaluate((e) => e.inert));
  }
  await btn("Cancel preview", modal).click();
  await btn("Compare templates").click();
  await modal.getByLabel("Second design").selectOption("lumiere");
  await modal.getByLabel("First design").selectOption("bloom");
  for (const id of ["lumiere", "bloom"])
    await modal.locator('[data-template="' + id + '"] .sf-copy h1', { hasText: "Private changes" }).waitFor();
  for (const [device, size] of [
    ["Mobile", 390],
    ["Tablet", 768],
    ["Desktop", 1200],
  ]) {
    await btn(device + " preview", modal).click();
    await modal.locator(".tg-window").first().waitFor();
    assert.deepEqual(
      await modal.locator(".tg-window").evaluateAll((nodes) => nodes.map((el) => [el.inert, el.offsetWidth])),
      [
        [true, size],
        [true, size],
      ],
    );
  }
  await modal.locator(".sf-copy h1").last().waitFor();
  await capture(editor, "comparison");
  assert.equal(await btn("Apply template", modal).count(), 0);
  await editor.keyboard.press("Escape");
  await modal.waitFor({ state: "hidden" });
  assert.ok(await btn("Compare templates").evaluate((el) => el === document.activeElement));
  assert.deepEqual(previewWrites, []);
  assert.equal((await live()).hero.heading, heading);
  assert.equal(await editor.getByLabel("Headline").inputValue(), "Private changes");
  await editor.getByLabel("Headline").fill(heading);
  await btn("Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  for (const [plan, count] of [
    ["basic", 6],
    ["premium", 17],
  ]) {
    await call("/api/billing/development-plan", token, { plan });
    await editor.reload();
    await btn("Prism").waitFor();
    await checkAccess(count);
    await checkStudio(plan === "basic" ? 3 : 7);
    const id = plan === "basic" ? "relay" : "vista";
    await btn("View demo", card(id)).click();
    await btn("Apply template", modal).click();
    await expect(editor.locator(".tg-preview [data-template=" + id + "] .sf-copy h1")).toHaveText(heading);
    await btn("Edit products").click();
    await btn("Edit product Field Jacket").waitFor();
    await btn("Edit page text").click();
    await editor.getByLabel("Catalogue heading", { exact: true }).waitFor();
    await btn("Edit banner").click();
    assert.equal(await editor.getByLabel("Headline", { exact: true }).inputValue(), heading);
    await btn("All").click();
    await btn("Orbit").click();
  }
  await editor.locator(".tg-preview .sf-copy h1").waitFor();
  await capture(editor, "templates-editor");
  await editor.setViewportSize({ width: 320, height: 780 });
  await checkWidth(editor, "editor mobile");
  await capture(editor, "templates-editor-mobile");
  await editor.setViewportSize(viewport);
  await editor.getByLabel("Buttons", { exact: true }).fill("#456789");
  await btn("Full-screen preview").click();
  await btn("Close demo", modal).click();
  await btn("View demo", card("nexus")).click();
  await btn("Apply template", modal).click();
  await editor.locator(".tg-preview [data-template=nexus] .sf-copy").waitFor();
  assert.equal(await editor.getByLabel("Buttons", { exact: true }).inputValue(), "#456789");
  editor.once("dialog", (d) => d.accept());
  await btn("Use recommended template styling").click();
  assert.equal(await editor.getByLabel("Headline").inputValue(), heading);
  assert.equal(
    await editor.getByLabel("Buttons", { exact: true }).inputValue(),
    initial.catalog.find((t) => t.id === "nexus").primaryColor.toLowerCase(),
  );
  await btn("Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  assert.equal((await live()).template.id, "orbit");
  await editor.reload();
  await editor.locator("[data-design=nexus][data-selected=true]").waitFor();
  await btn("Publish").click();
  await editor.getByText("Published to your storefront").waitFor();
  assert.equal((await live()).template.id, "nexus");
  const switchInAnotherTab = async (plan, expected) => {
    await call("/api/billing/development-plan", token, { plan });
    await editor.evaluate(() => {
      const billing = new BroadcastChannel("store-plan-changed");
      billing.postMessage("refresh");
      billing.close();
    });
    await editor.getByText(plan + " plan", { exact: true }).waitFor();
    await editor.locator("[data-design=" + expected + "][data-selected=true]").waitFor();
    assert.equal(await editor.getByLabel("Headline").inputValue(), "Editing in another tab");
  };
  await editor.getByLabel("Headline").fill("Editing in another tab");
  await switchInAnotherTab("basic", "orbit");
  await btn("Prism").click();
  await switchInAnotherTab("free", "orbit");
  await switchInAnotherTab("basic", "prism");
  await btn("Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  await editor.getByLabel("Headline").fill("Editing in another tab");
  await switchInAnotherTab("free", "orbit");
  await switchInAnotherTab("basic", "prism");
  await switchInAnotherTab("premium", "nexus");
  await editor.getByLabel("Headline").fill(heading);
  await btn("Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  assert.equal((await live()).template.id, "nexus");
  assert.equal((await live()).hero.heading, heading);
  console.log("PASS three-tier changes with unsaved content and draft fallbacks");
  let revision = (await call("/api/seller/website", token)).revision;
  const home = web + "/s/indigo-works";
  const layouts = new Set();
  const sizes = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
  const visual = require("./template-comparison.cjs")(shop);
  async function checkPage(id, view) {
    for (const width of sizes) {
      await shop.setViewportSize({ width, height: width < 700 ? 844 : 960 });
      await checkWidth(shop, id + " " + view + " " + width);
      if (view === "product" || view === "cart") {
        const action =
          view === "product"
            ? btn("Add to cart", shop)
            : shop.getByRole("link", { name: "Checkout", exact: true });
        assert.ok(
          await action.evaluate((el) => {
            el.scrollIntoView({ block: "center", behavior: "instant" });
            const box = el.getBoundingClientRect();
            return (
              box.width > 0 &&
              box.height >= 40 &&
              el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
            );
          }),
          id + " " + view + " purchase control obscured " + width,
        );
      }
      if (width === 1440 || width === 390) await visual.capture(id, view, width);
    }
    await shop.setViewportSize({ width: 320, height: 760 });
  }
  const second = await call("/auth/register", null, { email: "blank@example.test", password: randomUUID() });
  await call("/api/store", second.token, { name: "Studio without an image", slug: "studio-blank" });
  await call("/api/billing/development-plan", second.token, { plan: "premium" });
  let blankRevision = 0;
  for (const { id } of initial.catalog) {
    await call("/api/seller/website/publish", token, { revision: revision++, draft: { template: id } });
    await shop.goto(home);
    await shop.locator('[data-template="' + id + '"] .sf-copy h1').waitFor();
    assert.equal(await shop.locator(".sf-grid .sf-item").count(), photos.length);
    assert.equal(
      await shop.evaluate(
        () => performance.getEntriesByType("resource").filter((r) => /\/Home-[^/]+\.js$/.test(r.name)).length,
      ),
      1,
    );
    for (const width of sizes) {
      await shop.setViewportSize({ width, height: width < 700 ? 844 : 960 });
      await shop.waitForFunction(
        (src) => {
          const i = document.querySelector(".sf-cover img");
          return i?.currentSrc === src && i.complete && i.naturalWidth > 0;
        },
        width <= 640 ? mobile : desktop,
      );
      await checkWidth(shop, id + " " + width);
      if (width === 390 || width === 1440) {
        await visual.capture(id, "home", width);
      }
    }
    layouts.add(
      await shop.evaluate(() =>
        JSON.stringify(
          [".sf-hero", ".sf-cover", ".sf-copy", ".sf-image"].map((q) => {
            const { x, y, width, height } = document.querySelector(q).getBoundingClientRect();
            return [x, y, width, height].map(Math.round);
          }),
        ),
      ),
    );
    if (id === "eclipse") {
      await btn("Next spotlight", shop).click();
      await shop.locator(".ec-deck", { hasText: "Washed Denim" }).waitFor();
      await expect(shop.locator(".sf-copy h1")).toHaveText("Washed Denim");
      await expect(shop.locator(".sf-cover img")).toHaveAttribute("src", jpg("product-jeans-1"));
      await btn("Previous spotlight", shop).click();
    }
    if (id === "prism") {
      await shop.locator(".pr-book button").click();
      await shop.locator(".pr-book", { hasText: "Washed Denim" }).waitFor();
    }
    if (["nexus", "aurelia", "maison", "bloom", "prism", "terra", "eclipse"].includes(id)) {
      await shop.locator(".sf-header summary").click();
      await shop.locator(".sf-header .sf-directory a").first().waitFor();
      await shop.keyboard.press("Escape");
    }
    if (id === "nexus") {
      await shop.locator(".sf-bento button", { hasText: "denim" }).click();
      await expect(shop.locator(".sf-grid .sf-item")).toHaveCount(1);
      await shop.locator(".sf-bento button", { hasText: "All" }).click();
      await btn("Next spotlight", shop).click();
      await shop.locator(".sf-spotlight", { hasText: "Washed Denim" }).waitFor();
    }
    if (id === "velocity" || id === "eclipse") {
      await btn("Next products", shop).click();
      await shop.waitForFunction(() => document.querySelector(".sf-slider .sf-grid").scrollLeft > 0);
    }
    if (["nexus", "velocity", "lumiere", "eclipse"].includes(id)) {
      await shop.locator('.sf-actions a[aria-label="Search products"]').click();
      await shop.getByLabel("Product or collection").fill("Boxy");
      await shop.locator(".sf-search-hit", { hasText: "Boxy Tee" }).waitFor();
      await btn("Close Search products", shop).click();
    }
    if (!["orbit", "maison", "terra"].includes(id)) {
      await shop.locator(".sf-cart").click();
      await btn("Close Shopping bag", shop).click();
    }
    await shop.setViewportSize({ width: 320, height: 760 });
    await shop.setViewportSize({ width: 390, height: 844 });
    if (id === "bloom")
      assert.ok(
        await shop.locator(".bl-dock").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.bottom <= innerHeight && r.top > innerHeight - 120;
        }),
        "visible mobile dock",
      );
    if (id === "nexus")
      assert.ok(
        await shop
          .locator(".sf-bento .sf-categories button")
          .evaluateAll((tiles) => tiles.every((node) => node.clientHeight < 86)),
      );
    await btn("Open menu", shop).click();
    await shop.locator(".sf-drawer").waitFor();
    assert.ok(
      await shop.locator(".sf-drawer").evaluate((node) => {
        const styles = getComputedStyle(node);
        return node.scrollWidth <= node.clientWidth + 1 && styles.color !== styles.backgroundColor;
      }),
      id + " drawer overflow or invisible text",
    );
    await visual.capture(id, "menu", 390);
    await shop.getByRole("dialog").getByRole("link", { name: "Products" }).click();
    await shop.getByRole("heading", { name: "All products" }).waitFor();
    await checkPage(id, "listing");
    const catalog = shop.locator(".sf-catalog");
    if (id === "prism" || id === "maison") {
      await btn(id === "prism" ? "Compact" : "List", catalog).click();
      await checkWidth(shop, id + " alternative layout");
      await btn(id === "prism" ? "Editorial" : "Grid", catalog).click();
    }
    if (id === "nexus") {
      await btn("Collections", catalog).click();
      assert.equal(await catalog.locator("aside").count(), 0);
      await btn("Dense grid", catalog).click();
      await checkWidth(shop, "dense listing");
      await btn("Dense grid", catalog).click();
      await btn("Collections", catalog).click();
      await btn("Field Jacket image 2", catalog).click();
      assert.ok(
        (await catalog.locator(".sf-item .sf-image img").first().getAttribute("src")).includes(
          "showcase-men",
        ),
      );
    }
    const search = catalog.locator('input[type="search"]');
    await search.fill("boxy");
    await expect(catalog.locator(".sf-item")).toHaveCount(1);
    await search.fill("");
    async function refine(label, value) {
      if (id === "lumiere") await catalog.locator("summary").click();
      if (["eclipse", "maison", "velocity", "relay"].includes(id)) await btn("Filters", catalog).click();
      await catalog.locator('select[aria-label="' + label + '"]:visible').selectOption(value);
    }
    await refine("Sort by", "down");
    await catalog.locator(".sf-item").first().getByText("Zip Hoodie").waitFor();
    await refine("Sort by", "new");
    if (await catalog.locator(".sf-list-tabs:visible").count()) {
      await catalog
        .locator(".sf-list-tabs:visible button")
        .filter({ hasText: /^denim$/i })
        .click();
      await expect(catalog.locator(".sf-item")).toHaveCount(1);
      await catalog.locator(".sf-list-tabs:visible button").first().click();
    } else {
      await refine("Category", "denim");
      await expect(catalog.locator(".sf-item")).toHaveCount(1);
      await refine("Category", "");
    }
    await expect(catalog.locator(".sf-item")).toHaveCount(photos.length);
    const preview = shop.locator(".sf-catalog .sf-quick").first();
    if (await preview.count()) {
      await preview.click();
      const quick = shop.getByRole("dialog", { name: "Quick view" });
      await btn("Add to cart", quick).waitFor();
      await shop.keyboard.press("Escape");
      await quick.waitFor({ state: "hidden" });
      assert.ok(await preview.evaluate((el) => el === document.activeElement), id + " quick view focus");
      if (["orbit", "velocity", "bloom", "nexus"].includes(id)) {
        await preview.click();
        await btn("Add to cart", quick).click();
        await shop.locator(".sf-cart-view h1").waitFor();
        await btn("Remove", shop).click();
        await shop.goBack();
        await catalog.locator(".sf-item").first().waitFor();
      }
    }
    await shop.locator(".sf-grid .sf-item", { hasText: "Field Jacket" }).locator("h3").click();
    await btn("Add to cart", shop).waitFor();
    await checkPage(id, "product");
    if (id === "lumiere") {
      await shop.locator(".lu-purchase summary").click();
      assert.ok(!(await btn("Add to cart", shop).isVisible()));
      await shop.locator(".lu-purchase summary").click();
    }
    await btn("Next photo", shop).click();
    await shop.locator(".sf-photo").click();
    await shop.getByRole("dialog").getByRole("button", { name: "Previous photo" }).click();
    await shop.keyboard.press("Escape");
    if (["bloom", "velocity", "vista"].includes(id)) await btn("Navy", shop).click();
    else await shop.getByLabel("Color").selectOption("Navy");
    if (["velocity", "prism"].includes(id)) await btn("L", shop).click();
    else await shop.getByRole("combobox", { name: "Size" }).selectOption("L");
    await shop.locator(".sf-buy").getByText("₹2,090.00").waitFor();
    await btn("Add to cart", shop).click();
    await shop.locator(".sf-cart-view h1").waitFor();
    await btn("Increase quantity of Field Jacket", shop).click();
    await shop
      .locator(".sf-cart-view")
      .getByText(/Subtotal ₹4,180/)
      .waitFor();
    await btn("Decrease quantity of Field Jacket", shop).click();
    await checkPage(id, "cart");
    await shop.getByRole("link", { name: "Checkout", exact: true }).click();
    await shop.getByLabel("Full name").waitFor();
    await checkWidth(shop, id + " checkout");
    assert.equal(await shop.locator(".sf").getAttribute("data-template"), id);
    await shop.goto(home + "/cart");
    await btn("Remove", shop).click();
    await shop.getByText("Your cart is empty.").waitFor();
    await shop.goto(home + "/account/profile");
    await shop.locator(".sf .ca h1").waitFor();
    await checkWidth(shop, id + " profile");
    for (const route of ["about", "contact"]) {
      await shop.goto(home + "/" + route);
      await shop.locator(".sf-info").waitFor();
      await checkWidth(shop, id + " " + route);
    }
    const common = {
      primaryColor: "#174855",
      secondaryColor: "#C3E6DD",
      backgroundColor: "#FBF8F0",
      textColor: "#132736",
      headingFont: "DM Sans",
      bodyFont: "DM Sans",
    };
    await call("/api/seller/website/publish", token, { revision: revision++, draft: { branding: common } });
    await shop.goto(home);
    await shop.locator(".sf-copy h1").waitFor();
    assert.equal(
      await shop.locator(".sf").evaluate((el) => el.style.getPropertyValue("--brand").toLowerCase()),
      "#174855",
    );
    for (const width of [390, 1440]) {
      await shop.setViewportSize({ width, height: width === 390 ? 844 : 960 });
      await checkWidth(shop, id + " identical branding " + width);
      await visual.capture(id, "home", width, true);
    }
    await call("/api/seller/website/publish", token, {
      revision: revision++,
      draft: { branding: Object.fromEntries(Object.keys(common).map((k) => [k, ""])) },
    });
    await call("/api/seller/website/publish", second.token, {
      revision: blankRevision++,
      draft: {
        template: id,
        hero: {
          heading: "LongLabel".repeat(16),
          subheading: "Text ".repeat(60),
          buttonText: "Collection".repeat(5),
        },
      },
    });
    await shop.goto(web + "/s/studio-blank");
    await shop.locator(".sf-hero .sf-art").waitFor();
    await shop.getByText("No products are available yet.").waitFor();
    for (const width of [320, 1024]) {
      await shop.setViewportSize({ width, height: 800 });
      await checkWidth(shop, id + " empty catalog " + width);
    }
    console.log(
      "PASS",
      id,
      "9 widths, images, lazy loading, navigation, gallery, variants, cart, checkout, profile and empty catalog",
    );
  }
  visual.compare();
  // Small stores should still have a usable shop when all optional content
  // and imagery is missing. Never edit the comparison store for these cases.
  const sparse = await call("/api/store/me", second.token);
  const sparseId = new mongoose.Types.ObjectId(sparse._id);
  await db
    .collection("stores")
    .updateOne(
      { _id: sparseId },
      { $set: { name: "Studio of handmade accessories and everyday essentials" } },
    );
  for (const count of [1, 2]) {
    await db.collection("products").insertOne({
      name: count === 1 ? "Handcrafted".repeat(7) : "Leather purse",
      category: count === 1 ? "accessories" : "bags",
      description: "",
      storeId: sparseId,
      createdAt: new Date(),
      basePrice: 540,
      images: [],
      variants: [],
    });
    for (const { id } of initial.catalog) {
      await call("/api/seller/website/publish", second.token, {
        revision: blankRevision++,
        draft: { template: id, hero: { enabled: count === 1 } },
      });
      await shop.goto(web + "/s/studio-blank");
      await shop.locator(".sf-grid .sf-item").first().waitFor();
      assert.equal(await shop.locator(".sf-grid .sf-item").count(), count);
      assert.equal(await shop.locator(".sf-grid .sf-item .sf-image .sf-art").count(), count);
      for (const width of [320, 1024]) {
        await shop.setViewportSize({ width, height: 800 });
        await checkWidth(shop, id + " " + count + " products " + width);
      }
    }
  }
  console.log(
    "PASS one and two products, missing photos and logo, disabled banner and long names on every design",
  );

  await db.collection("products").insertMany(
    Array.from({ length: 98 }, (_, i) => ({
      name: "Edition " + i,
      category: "collection " + (i % 8),
      storeId: sparseId,
      basePrice: 750,
      images: [],
      variants: [],
      createdAt: new Date(),
    })),
  );
  for (const { id } of initial.catalog) {
    await call("/api/seller/website/publish", second.token, {
      revision: blankRevision++,
      draft: { template: id },
    });
    await shop.goto(web + "/s/studio-blank/products");
    await shop.locator(".sf-catalog .sf-item").first().waitFor();
    const largeCatalog = shop.locator(".sf-catalog .sf-item");
    await expect(largeCatalog).toHaveCount(24);
    const more = shop.getByRole("button", { name: /^Load more/ });
    for (const total of [48, 72, 96, 100]) {
      await more.click();
      await expect(largeCatalog).toHaveCount(total);
    }
    assert.equal(await more.count(), 0);
    assert.equal(await shop.locator(".sf-catalog .sf-item").count(), 100);
    for (const width of [320, 1440]) {
      await shop.setViewportSize({ width, height: 900 });
      await checkWidth(shop, id + " large catalog " + width);
    }
  }
  console.log("PASS 100 products per catalog on all designs");
  assert.equal(layouts.size, 17);
  assert.deepEqual(errors, []);
  console.log(
    "PASS gallery locks, search, filters, safe previews, draft reload, publishing and 17 distinct layouts",
  );
};
