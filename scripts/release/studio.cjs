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
  await button(editor, "Save draft").click();
  await editor.getByText("Draft saved privately").waitFor();
  const before = await call("/api/public/studio/website");
  assert.equal(before.faq, null);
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
  await shopper.getByText("Where do you ship?").click();
  await shopper.getByText("Across India").waitFor();
  await shopper.getByRole("link", { name: "Shipping", exact: true }).click();
  await shopper.getByText("Delivery by courier").waitFor();
  await shopper.goto(root + "/products");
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
  assert.deepEqual(errors, []);
  console.log(
    "PASS private slides, FAQ, shipping, metadata, variant filters, quantity and Buy now",
    viewport.width,
  );
};
