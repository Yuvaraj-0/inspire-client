const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { expect } = require("@playwright/test");

module.exports = async function studio({ viewport, call, newContext, mongoose, web }) {
  const credentials = { email: "studio@example.test", password: randomUUID() };
  const { token } = await call("/auth/register", null, credentials);
  const store = await call("/api/store", token, { name: "Indigo Works", slug: "studio" });
  const storeId = new mongoose.Types.ObjectId(store._id);
  const { insertedId } = await mongoose.connection.collection("products").insertOne({
    storeId,
    name: "Field Jacket",
    basePrice: 1000,
    images: [],
    createdAt: new Date(),
    category: "denim",
    variants: [
      { color: "Indigo", colorHex: "#25366A", images: [], sizes: [{ size: "M", stock: 1, price: 1200 }] },
      { color: "Navy", colorHex: "#08204D", images: [], sizes: [{ size: "L", stock: 2, price: 1700 }] },
    ],
  });
  const editor = await (await newContext({ viewport })).newPage();
  const shopper = await (await newContext({ viewport, reducedMotion: "reduce" })).newPage();
  const root = web + "/s/studio";
  const errors = [];
  for (const p of [editor, shopper]) {
    p.setDefaultTimeout(8000);
    p.on("pageerror", (error) => errors.push(error.message));
  }
  await editor.goto(web + "/dashboard/website");
  await editor.locator("input[type=email]").fill(credentials.email);
  await editor.locator("input[type=password]").fill(credentials.password);
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  await button(editor, "Sign In").click();
  await editor.getByLabel("Headline", { exact: true }).fill("A closer look");
  await editor.getByText("Slides & promotions", { exact: true }).click();
  await editor.getByLabel("Time per slide").selectOption("4");
  await button(editor, "Add promotion").click();
  await editor.getByLabel("Slide title").fill("Featured denim");
  await editor.getByLabel("Action link").selectOption("/products/" + insertedId);
  await editor.getByText("FAQs & policies", { exact: true }).click();
  await editor.getByLabel("Show FAQ page").check();
  await button(editor, "Add question").click();
  await editor.getByLabel("Question", { exact: true }).fill("Where do you ship?");
  await editor.getByLabel("Answer", { exact: true }).fill("Across India");
  await editor.getByLabel("Shipping", { exact: true }).check();
  await editor.getByLabel("Page content", { exact: true }).fill("Delivery by courier");
  await editor.getByText("Search & sharing", { exact: true }).click();
  await editor.getByLabel("Site title").fill("Indigo studio");
  await button(editor, "Page text").click();
  const editPage = editor.getByRole("combobox", { name: "Edit page", exact: true });
  const preview = editor.locator(".tg-preview");
  const writes = [];
  function watch(request) {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method())) writes.push(new URL(request.url()).pathname);
  }
  editor.on("request", watch);
  for (const [page, label, value] of [
    ["products", "Catalogue heading", "Denim collection"],
    ["product", "Note on every product", "Cut and sewn in Chennai"],
    ["faq", "FAQ heading", "Good to know"],
    ["cart", "Cart heading", "Your selection"],
    ["checkout", "Checkout message", "We dispatch on Mondays"],
  ]) {
    await editPage.selectOption(page);
    await editor.getByLabel(label, { exact: true }).fill(value);
    if (viewport.width < 1024) await button(editor, "Preview").click();
    await expect(preview.getByLabel("Preview page")).toHaveValue(page);
    await expect(preview.locator(".sf-main")).toContainText(value);
    if (viewport.width < 1024) await button(editor, "Edit").click();
  }
  assert.deepEqual(writes, []);
  editor.off("request", watch);
  await editor.getByLabel("After the order", { exact: true }).fill("Thank you for supporting our workshop");
  await editPage.selectOption("home");
  await button(editor, "Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  const before = await call("/api/public/studio/website");
  assert.equal(before.faq, null);
  assert.equal(before.labels.checkoutNote, "");
  assert.equal(before.homepage.promotionalBanners.length, 0);
  await button(editor, "Publish").click();
  await editor.getByText("Published to your storefront").waitFor();
  await shopper.goto(root);
  const headline = shopper.locator(".sf-hero h1");
  await expect(headline).toHaveText("A closer look");
  await expect(shopper).toHaveTitle("Indigo studio");
  await button(shopper, "Play banners").waitFor();
  await button(shopper, "Next banner").click();
  await expect(headline).toHaveText("Featured denim");
  await expect(shopper.locator(".sf-copy .sf-button")).toHaveAttribute(
    "href",
    "/s/studio/products/" + insertedId,
  );
  await shopper.getByRole("link", { name: "FAQs", exact: true }).click();
  await shopper.getByRole("heading", { name: "Good to know" }).waitFor();
  await shopper.getByText("Where do you ship?").click();
  await shopper.getByText("Across India").waitFor();
  await shopper.getByRole("link", { name: "Shipping", exact: true }).click();
  await shopper.getByText("Delivery by courier").waitFor();
  await shopper.goto(root + "/products");
  await shopper.getByRole("heading", { name: "Denim collection" }).waitFor();
  await button(shopper, "Refine").click();
  const panel = shopper.getByRole("dialog", { name: "Refine products" });
  await panel.getByLabel("Size").selectOption("L");
  await panel.getByLabel("Color").selectOption("Indigo");
  await button(panel, "Apply filters").click();
  await shopper.getByText("No matching products.").waitFor();
  await shopper.reload();
  await shopper.getByText("No matching products.").waitFor();
  await button(shopper, "Clear all").click();
  await button(shopper, "Large grid").click();
  await expect(shopper.locator(".sf-results")).toHaveAttribute("data-density", "roomy");
  await shopper.locator(".sf-item h3").first().click();
  await shopper.getByRole("combobox", { name: "Color" }).selectOption("Navy");
  await button(shopper, "Increase amount").click();
  await expect(button(shopper, "Increase amount")).toBeDisabled();
  await button(shopper, "Buy now").click();
  await shopper.getByLabel("Full name").waitFor();
  await expect(shopper.locator(".co-total")).toContainText("3,400");
  // Re-enter with a paid fixture and edit the same item from the website,
  // preserving a private banner while its live variant price changes.
  await call("/api/billing/development-plan", token, { plan: "basic" });
  await editor.reload();
  await button(editor, "Studio").click();
  await button(editor.locator('[data-design="relay"]'), "View demo").click();
  const demo = editor.getByRole("dialog", { name: "Relay demo" });
  await expect(demo.locator(".sf-copy h1")).toHaveText("Turn up the everyday");
  await button(demo, "Apply template").click();
  await expect(editor.getByLabel("Headline", { exact: true })).toHaveValue("A closer look");
  await button(editor, "All").click();
  await button(editor, "Edit banner").click();
  await editor.getByLabel("Headline", { exact: true }).fill("Summer studio");
  await editor.getByLabel("Button text", { exact: true }).fill("Shop summer");
  await button(editor, "Labels").click();
  await editor.getByLabel("Products link", { exact: true }).fill("Shop pieces");
  await editor.getByLabel("Benefit 1").fill("Hand sewn");
  await editor.getByLabel("Desktop banner").setInputFiles({
    name: "cover.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWPQDmnUDmlkgFAAGrYEASSJDc8AAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await button(editor, "Products & collections").click();
  await editor.getByLabel("Spotlight product").selectOption(String(insertedId));
  await editor.getByRole("checkbox", { name: "Field Jacket" }).check();
  if (viewport.width > 900) {
    const tile = editor.locator(".tg-preview .sf-cell").first();
    await tile.scrollIntoViewIfNeeded();
    const box = await tile.boundingBox();
    await editor.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  } else {
    await button(editor, "Edit product Field Jacket").click();
  }
  const dialog = editor.getByRole("dialog", { name: "Edit catalogue product" });
  await dialog.getByLabel("Price (₹)", { exact: true }).first().fill("1350");
  await button(dialog, "Save product").click();
  await dialog.waitFor({ state: "hidden" });
  const item = await call("/api/public/studio/products/" + insertedId);
  assert.equal(item.variants[0].sizes[0].price, 1350);
  await expect(editor.getByLabel("Headline", { exact: true })).toHaveValue("Summer studio");
  await button(editor, "Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  const saved = (await call("/api/seller/website", token)).draft;
  assert.equal(saved.template, "relay");
  assert.equal(saved.hero.heading, "Summer studio");
  assert.doesNotMatch(JSON.stringify(saved), /sample-|Voltpoint|Turn up the everyday/);
  assert.equal((await call("/api/public/studio/website")).hero.heading, "A closer look");
  await editor.reload();
  await expect(editor.getByLabel("Headline", { exact: true })).toHaveValue("Summer studio");
  await button(editor, "Haven").click();
  await button(editor, "Relay").click();
  await button(editor, "Publish").click();
  await editor.getByText("Published to your storefront").waitFor();
  const published = await call("/api/public/studio/website");
  assert.equal(published.homepage.spotlightId, String(insertedId));
  assert.ok(published.hero.desktopImage);
  const guest = await (await newContext({ viewport, reducedMotion: "reduce" })).newPage();
  guest.setDefaultTimeout(8000);
  await guest.goto(root);
  await guest.locator('[data-template="relay"] .sf-copy h1', { hasText: "Summer studio" }).waitFor();
  await guest.getByText("Hand sewn", { exact: true }).waitFor();
  await guest.locator(".sf-categories a").first().click();
  await guest.getByRole("heading", { name: "Denim collection" }).waitFor();
  await guest.locator(".sf-item h3").first().click();
  await guest.reload();
  await guest.getByText("Cut and sewn in Chennai").waitFor();
  await guest.getByLabel("Color").selectOption("Navy");
  await button(guest, "Add to cart").click();
  await guest.getByRole("heading", { name: "Your selection" }).waitFor();
  await guest.getByRole("link", { name: "Checkout", exact: true }).click();
  await guest.getByText("We dispatch on Mondays").waitFor();
  for (const [label, value] of [
    ["Full name", "Test buyer"],
    ["Email address", "fixture@example.test"],
    ["Phone number", "9876543211"],
    ["Delivery address", "Park Road"],
    ["City", "Chennai"],
    ["State", "Tamil Nadu"],
    ["Postal code", "600001"],
  ])
    await guest.getByLabel(label).fill(value);
  await button(guest, "Place order").click();
  await guest.getByRole("heading", { name: "Order confirmed" }).waitFor();
  await guest.getByText("Thank you for supporting our workshop").waitFor();
  console.log(
    "PASS template switching, catalogue edits, private banner, publish and guest order",
    viewport.width,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS private slides, FAQ, shipping, metadata, variant filters, quantity and Buy now",
    viewport.width,
  );
};
