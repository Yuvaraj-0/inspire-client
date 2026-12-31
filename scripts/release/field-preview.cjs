const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { expect } = require("@playwright/test");

module.exports = async function fieldPreview({ web, call, newContext, viewport }) {
  const email = "editor@example.test",
    password = randomUUID();
  const { token } = await call("/auth/register", null, { email, password });
  await call("/api/store", token, { name: "Willow Studio", slug: "willow-studio" });
  const context = await newContext({ viewport, reducedMotion: "reduce", hasTouch: true });
  await context.addCookies([{ name: "techvstore_cookies", value: "rejected", url: web }]);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [],
    writes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const btn = (name, scope = page) => scope.getByRole("button", { name, exact: true });
  const field = (id) => page.locator('[data-field="' + id + '"]');
  const input = (id) => field(id).locator("input,textarea,select").first();
  const label = (name) => page.getByLabel(name, { exact: true });
  const preview = page.locator(".tg-preview");
  const active = preview.locator("[data-field-active]");
  const shot = async (name) => {
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        animations: "disabled",
        path: process.env.STYLE_CAPTURE + "/field-" + name + ".png",
      });
  };
  const centered = async (node) =>
    node.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const open = async (name) => {
    const el = page.locator('[data-editor="' + name + '"]');
    if (!(await el.evaluate((n) => n.open))) await el.locator("summary").first().click();
  };
  const check = async (id, text) => {
    await expect(active).toHaveCount(1);
    await expect(active).toHaveAttribute("data-field-active", id);
    if (text) await expect(active).toContainText(text);
    await expect
      .poll(() =>
        active.evaluate((el) => {
          const r = el.getBoundingClientRect(),
            bounds = el.closest(".tg-screen").getBoundingClientRect();
          return r.bottom > bounds.top && r.top < bounds.bottom && r.right > bounds.left && r.left < bounds.right;
        }),
      )
      .toBe(true);
  };
  const fits = async () =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "page overflow");
  const mobile = async (width) => {
    await page.setViewportSize({ width, height: width === 320 ? 680 : 844 });
    await fits();
  };
  const peek = async (id, text) => {
    await field(id).locator(".fe-eye").tap();
    await btn("Back to editing").waitFor();
    await check(id, text);
    await fits();
  };
  const back = async (id, how = "button") => {
    if (how === "history") await page.goBack();
    else if (how === "escape") await page.keyboard.press("Escape");
    else await btn("Back to editing").tap();
    await expect(btn("Back to editing")).toHaveCount(0);
    await expect(input(id)).toBeFocused();
  };
  const headline = "hero.heading";
  const file = {
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWPQDmnUDmlkgFAAGrYEASSJDc8AAAAASUVORK5CYII=",
      "base64",
    ),
  };
  try {
    await page.goto(web + "/dashboard/website");
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await btn("Sign In").click();
    const designs = page.locator(".tg-market article[data-design]");
    const unlocked = () => designs.locator(".tg-buttons button.tg-primary");
    await expect(designs).toHaveCount(17);
    await expect(unlocked()).toHaveCount(1);
    await open("Featured selection");
    await input("spotlight").focus();
    await page.getByText("Add a product to preview this setting.", { exact: true }).waitFor();
    await call("/api/billing/development-plan", token, { plan: "basic" });
    await page.reload();
    await expect(unlocked()).toHaveCount(6);
    await call("/api/billing/development-plan", token, { plan: "premium" });
    await call("/api/seller/products", token, { name: "Linen tote", category: "Bags", basePrice: 599 });
    await page.reload();
    await expect(unlocked()).toHaveCount(17);
    page.on("request", (r) => {
      if (["POST", "PATCH", "DELETE", "PUT"].includes(r.method())) writes.push(new URL(r.url()).pathname);
    });
    await input(headline).fill("Everyday essentials");
    await input("hero.subheading").fill("Linen bags, made in small batches in Chennai.");
    await input("hero.buttonText").fill("Shop bags");
    const ids = await designs.evaluateAll((nodes) => nodes.map((n) => n.dataset.design));
    for (const id of ids) {
      const design = page.locator('article[data-design="' + id + '"]');
      await design.locator(".tg-buttons button.tg-primary").click();
      await preview.locator('.sf[data-template="' + id + '"] .sf-hero-title').waitFor();
      for (const [key, text] of [
        [headline, "Everyday essentials"],
        ["hero.subheading", "Linen bags"],
        ["hero.buttonText", "Shop bags"],
        ["hero.buttonLink", "Shop bags"],
      ]) {
        await input(key).focus();
        await check(key, text);
        await expect(input(key)).toBeFocused();
      }
      await fits();
    }
    console.log("PASS 1 / 6 / 17 eligibility and exact banner fields", ids);
    await mobile(390);
    for (const id of ids) {
      await page.locator('article[data-design="' + id + '"] .tg-buttons button.tg-primary').click();
      await centered(input(headline));
      await peek(headline, "Everyday essentials");
      await expect(preview.locator(".sf[data-template=" + id + "]")).toHaveCount(1);
      await expect(preview.locator(".tg-window")).toHaveCSS("width", "390px");
      await back(headline);
    }
    console.log("PASS phone quick preview and return on all 17 designs");
    await page.setViewportSize(viewport);
    await btn("Orbit").click();
    await centered(input(headline));
    await input(headline).focus();
    await check(headline, "Everyday essentials");
    await shot("desktop");
    await btn("Help for Headline").click();
    await page.getByText("This is the main title on your homepage banner.").waitFor();
    await shot("help");
    await btn("Show in preview").click();
    await check(headline);
    const description = preview.locator(".sf-intro p");
    const box = await description.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(input("hero.subheading")).toBeFocused();
    await check("hero.subheading");
    await input("hero.subheading").fill("A very long text for testing the position of the banner. ".repeat(8));
    await input(headline).focus();
    await input("hero.buttonText").focus();
    await check("hero.buttonText");
    await input("hero.enabled").uncheck();
    await input(headline).focus();
    await expect(active).toHaveCount(0);
    await btn("Go to setting").click();
    await expect(input("hero.enabled")).toBeFocused();
    await input("hero.enabled").check();
    await input("hero.subheading").fill("Linen bags, made in small batches in Chennai.");
    await open("Slides & promotions");
    await open("Homepage sections");
    await input("section.promotionalBanners").check();
    for (const name of ["First offer", "Second offer"]) {
      await btn("Add promotion").click();
      await label("Slide title").last().fill(name);
    }
    const second = await label("Slide title")
      .last()
      .evaluate((el) => el.closest("[data-field]").dataset.field);
    await btn("Move promotion 2 up").click();
    await input(second).focus();
    await check(second, "Second offer");
    await expect(preview.locator(".sf-hero")).toHaveAttribute("data-slide", "1");
    await btn("Next location").click();
    await preview.locator(".sf-editions h2[data-field-active]").waitFor();
    await open("Featured selection");
    await label("Linen tote").check();
    await preview.locator("[data-item][data-field-active]").waitFor();
    await label("bags").check();
    await label("Collection name").fill("Our linen bags");
    await check("collection.name.bags", "Our linen bags");
    await open("about");
    await input("about.enabled").check();
    await input("about.description").fill("Born in Chennai");
    await check("about.description", "Born in Chennai");
    await input("contact.enabled").check();
    await input("contact.email").fill("hello@example.com");
    await check("contact.email", "hello@example.com");
    await input("section.contact").check();
    await open("copy");
    await page.locator('article[data-design="aurelia"] .tg-buttons button.tg-primary').click();
    await preview.locator("[data-template=aurelia] [data-home-contact]").waitFor();
    await input("labels.contactHeading").fill("Stay connected");
    await check("labels.contactHeading", "Stay connected");
    await btn("Next location").click();
    await check("labels.contactHeading", "Stay connected");
    await expect(preview.locator(".fe-status [aria-label='Next location']")).toContainText("2 /");
    await expect(preview.locator(".fe-status")).toContainText("Contact section");
    await btn("Next location").click();
    await preview.locator(".sf-footer [data-field-active]").waitFor();
    await expect(preview.locator(".fe-status")).toContainText("Footer");
    await btn("Orbit").click();
    await input("labels.contactHeading").focus();
    await check("labels.contactHeading", "Stay connected");
    await centered(input("labels.contactHeading"));
    await shot("invitation");
    await open("FAQs & policies");
    await input("faq.enabled").check();
    for (const name of ["Delivery", "Returns"]) {
      await btn("Add question").click();
      await label("Question")
        .last()
        .fill(name + "?");
      await label("Answer")
        .last()
        .fill(name + " information");
    }
    const faq = await page.locator('[data-field^="faq.answer."]').last().getAttribute("data-field");
    await check(faq, "Returns information");
    await input("policy.shipping-policy.enabled").check();
    await input("policy.shipping-policy.content").fill("Ships within three days");
    await check("policy.shipping-policy.content", "Ships within three days");
    await open("pageCopy");
    await input("page").selectOption("checkout");
    await input("labels.checkoutNote").fill("Confirm your address");
    await check("labels.checkoutNote", "Confirm your address");
    await open("Search & sharing");
    await btn("Help for Site title").click();
    await expect(page.locator(".fe-card")).toContainText("browser tab");
    assert.equal(await btn("Show in preview").count(), 0);
    await page.keyboard.press("Escape");
    await expect(page.locator(".fe-card")).toHaveCount(0);
    await btn("Help for Site title").click();
    await btn("Ask me", page.locator(".fe-card")).click();
    await label("Seller question").waitFor();
    await page.keyboard.press("Escape");
    await btn("Preview Store logo").click();
    await check("logo");
    await btn("Back to editing").click();
    await expect(btn("Upload logo")).toBeFocused();
    await label("Choose store logo").setInputFiles(file);
    await btn("Help for Zoom").click();
    await expect(page.locator(".fe-card")).toContainText("crop");
    await page.keyboard.press("Escape");
    await expect(page.locator(".fe-card")).toHaveCount(0);
    await btn("Apply crop").click();
    await btn("Save logo").waitFor();
    await btn("Preview Store logo").click();
    await check("logo");
    await expect(active).toHaveAttribute("src", /^blob:/);
    await btn("Back to editing").click();
    await expect(btn("Replace logo")).toBeFocused();
    await btn("Cancel", page.locator(".sw-logo-save")).click();
    await btn("Add product").click();
    const editor = page.locator("[data-catalog-dialog]");
    await label("Product name").fill("Private product");
    await btn("Add color", editor).click();
    await label("Stock").fill("8");
    await btn("Help for Stock").click();
    await expect(page.locator(".fe-card")).toContainText("Zero makes this option unavailable");
    await page.keyboard.press("Escape");
    await expect(page.locator(".fe-card")).toHaveCount(0);
    await expect(label("Stock")).toHaveValue("8");
    await btn("Add size", editor).click();
    await label("Stock").last().fill("5");
    const stocks = await editor
      .locator('[data-field^="product.stock."]')
      .evaluateAll((rows) => rows.map((r) => r.dataset.field));
    assert.equal(new Set(stocks).size, 2);
    await btn("Manage categories", editor).click();
    const categories = page.getByRole("dialog", { name: "Manage categories" });
    await categories.getByLabel("New category").fill("Draft category");
    await btn("Help for Category name", categories).click();
    await expect(page.locator(".fe-card")).toContainText("product filters");
    await page.keyboard.press("Escape");
    await expect(page.locator(".fe-card")).toHaveCount(0);
    await expect(categories.getByLabel("New category")).toHaveValue("Draft category");
    await page.keyboard.press("Escape");
    await expect(categories).toHaveCount(0);
    await expect(label("Stock").last()).toHaveValue("5");
    await btn("Close product editor").click();
    console.log(
      "PASS reverse navigation, switching, hidden sections, repeated items, product help, page and chat coverage",
    );
    for (const width of [390, 320, 768]) {
      await mobile(width);
      await centered(input(headline));
      await input(headline).focus();
      await input(headline).evaluate((el) => el.setSelectionRange(3, 6));
      if (width === 390) await shot("phone-editor");
      await peek(headline, "Everyday essentials");
      if (width === 390) await shot("phone-preview");
      await back(headline, width === 768 ? "history" : width === 320 ? "escape" : "button");
      assert.deepEqual(await input(headline).evaluate((el) => [el.selectionStart, el.selectionEnd]), [3, 6]);
      await page.keyboard.type("XYZ");
      await expect(input(headline)).toHaveValue("EveXYZay essentials");
      await input(headline).fill("Everyday essentials");
      await input("hero.mobileImage").setInputFiles(file);
      await peek("hero.mobileImage");
      await expect(active).toHaveAttribute("src", /^blob:/);
      await back("hero.mobileImage");
      await peek(faq, "Returns information");
      await back(faq);
      await peek(second, "Second offer");
      await back(second);
      await peek("labels.checkoutNote", "Confirm your address");
      await back("labels.checkoutNote");
      await expect(input("page")).toHaveValue("checkout");
      await fits();
    }
    await mobile(390);
    await centered(input(headline));
    await btn("Help for Headline").tap();
    await btn("Show in preview").tap();
    await check(headline, "Everyday essentials");
    await back(headline);
    await btn("Guide me through this design").click();
    const step = await label("Jump to a step").inputValue();
    await peek(headline);
    await back(headline);
    assert.equal(await label("Jump to a step").inputValue(), step);
    await btn("Exit guide").click();
    assert.deepEqual(errors, []);
    assert.deepEqual(writes, []);
    console.log("PASS phone and tablet focus, selections, Back, Escape, draft photos, guide, no network writes");
  } catch (error) {
    console.error("Browser errors", errors);
    await shot("failure");
    throw error;
  }
};
