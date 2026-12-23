const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
module.exports = async function accounts({ web, api, call, newContext, viewport, mongoose }) {
  const password = randomUUID();
  const owner = "owner@example.test",
    buyer = "buyer@example.test";
  const seller = await call("/auth/register", null, { email: owner, password });
  await call("/auth/register", null, { email: buyer, password });
  await call("/api/store", seller.token, { name: "Oak & Linen", slug: "linen" });
  await call("/api/seller/products", seller.token, {
    name: "Linen shirt",
    category: "tops",
    basePrice: 900,
    variants: [{ color: "Midnight", colorHex: "#191970", sizes: [{ size: "M", price: 795, stock: 3 }] }],
  });
  const page = await (await newContext({ viewport })).newPage();
  const admin = await (await newContext({ viewport })).newPage();
  const errors = [];
  for (const p of [page, admin]) {
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) => errors.push(e.name));
    p.on("response", (r) => {
      if (r.status() >= 400 && r.url().startsWith(api)) errors.push(r.status());
    });
    p.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("Failed to load resource")) errors.push("console error");
    });
  }
  const root = web + "/s/linen";
  const button = (name, p = page) => p.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const nav = (name) =>
    page
      .getByRole("navigation", { name: "Account navigation" })
      .getByRole("link", { name, exact: true })
      .click();
  async function login(p, email) {
    await p.locator("input[type=email]").fill(email);
    await p.locator("input[type=password]").fill(password);
    await button("Sign In", p).click();
  }
  async function capture(name, width) {
    await page.setViewportSize({ width, height: 880 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.mouse.move(1, 1);
    await page.waitForTimeout(320);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      name + " overflow at " + width,
    );
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        path: process.env.STYLE_CAPTURE + "/" + name + width + ".jpg",
        animations: "disabled",
        quality: 85,
        fullPage: true,
      });
  }
  await page.goto(root);
  await link("Customer sign in").click();
  await login(page, buyer);
  await page.getByText("No orders yet").waitFor();
  await nav("My profile");
  await button("Edit profile").click();
  await page.getByLabel("Full name").fill("Sam Avery");
  await page.getByLabel("Mobile number").fill("9876543210");
  await button("Save changes").click();
  await page.getByText("Profile saved", { exact: true }).first().waitFor();
  await page.reload();
  await page.getByText("9876543210", { exact: true }).waitFor();
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWPQDmnUDmlkgFAAGrYEASSJDc8AAAAASUVORK5CYII=",
    "base64",
  );
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "avatar.png", mimeType: "image/png", buffer: png });
  await button("Save photo").click();
  await button("Remove photo").waitFor();
  page.on("dialog", async (d) => d.accept());
  await button("Remove photo").click();
  await button("Remove photo").waitFor({ state: "hidden" });
  await capture("profile", 390);
  await nav("Saved addresses");
  await button("Add address").click();
  for (const [field, value] of Object.entries({
    "Delivery address": "20 High Street",
    City: "Chennai",
    State: "Tamil Nadu",
    "PIN code": "600001",
  })) {
    await page.getByLabel(field, { exact: true }).fill(value);
  }
  await button("Save address").click();
  await button("Edit").click();
  await page.getByLabel("Delivery address", { exact: true }).fill("22 High Street");
  await button("Save address").click();
  await page.getByText(/22 High Street/).waitFor();
  await capture("address-book", 390);
  await page.goto(root + "/products");
  await page.getByRole("link", { name: /Linen shirt/ }).click();
  await button("Add to cart").click();
  await link("Checkout").click();
  await page.getByLabel("Use a saved address").waitFor();
  await page.waitForFunction(() => document.querySelector("#co-address")?.value === "22 High Street");
  await page.getByLabel("Use a saved address").selectOption({ index: 1 });
  assert.equal(await page.getByLabel("Delivery address", { exact: true }).inputValue(), "22 High Street");
  await button("Place order").click();
  await link("Track order").click();
  await page.getByText("Your order has been received").first().waitFor();
  const tracking = page.url();
  await admin.goto(web + "/dashboard/orders");
  await login(admin, owner);
  await button("View details", admin).click();
  await admin.getByText("Shipping information", { exact: true }).waitFor();
  await admin.getByLabel("Courier company").fill("Local Express");
  await admin.getByLabel("Tracking number").fill("LIN12345");
  await admin.getByLabel("Courier tracking URL").fill("https://example.test/LIN12345");
  await button("Save shipping", admin).click();
  await admin.getByText("Shipment saved", { exact: true }).first().waitFor();
  async function status(value) {
    await admin.getByLabel("New status").selectOption(value);
    const updated = admin.waitForResponse(
      (r) => r.url().endsWith("/status") && r.request().method() === "PUT",
    );
    await button("Update status", admin).click();
    assert.ok((await updated).ok());
    await admin.locator(".sd-badge[data-status=" + value + "]").waitFor();
    if (value !== "out_for_delivery") await button("Refresh tracking").click();
    await page
      .locator(".ca-status." + value)
      .waitFor({ timeout: value === "out_for_delivery" ? 31000 : 5500 });
  }
  await status("processing");
  await status("shipped");
  await link("Track with courier").waitFor();
  for (const width of [320, 375, 390, 430, 768, 1024, 1440]) await capture("tracking", width);
  await nav("My account");
  await page.getByText("Welcome back, Sam").waitFor();
  for (const width of [1440, 390, 320]) await capture("account", width);
  await page.getByRole("link", { name: /Active orders/ }).click();
  await page.getByLabel("Search orders").fill("missing");
  await page.getByText("No matching orders").waitFor();
  await button("Clear filters").click();
  await link("View details").click();
  await page.getByText(/22 High Street/).waitFor();
  const products = mongoose.connection.collection("products");
  await products.updateOne(
    { name: "Linen shirt" },
    { $set: { "variants.0.sizes.0.price": 850, "variants.0.sizes.0.stock": 1 } },
  );
  await button("Buy again").click();
  await page.getByText(/now costs/).waitFor();
  await button("Buy again").click();
  await page.getByText(/is unavailable in this option/).waitFor();
  await link("View cart").click();
  await page.getByText("Subtotal ₹850.00").waitFor();
  await page.goto(tracking);
  await status("out_for_delivery");
  await status("delivered");
  const buyerAccount = await call("/auth/login", null, { email: buyer, password });
  const [item] = await call("/api/seller/products", seller.token);
  const cancelled = await call("/api/public/linen/orders", buyerAccount.token, {
    requestId: randomUUID(),
    delivery: {
      name: "Sam",
      phone: "9876543210",
      email: buyer,
      address: "123 Street",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600001",
    },
    items: [{ productId: item.id, color: "Midnight", size: "M", quantity: 1 }],
  });
  const response = await fetch(api + "/api/seller/orders/" + cancelled.orderId + "/status", {
    method: "PUT",
    headers: { Authorization: "Bearer " + seller.token, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "cancelled" }),
  });
  assert.ok(response.ok);
  await page.goto(root + "/account/orders/" + cancelled.orderId + "/track");
  await page.getByText("This order was cancelled").first().waitFor();
  assert.equal(await page.locator(".ca-route").count(), 0);
  await nav("Saved addresses");
  await button("Delete").click();
  await page.getByText("Where should we deliver?").waitFor();
  await nav("Account settings");
  await page.getByLabel("Current password").waitFor();
  await mongoose.connection
    .collection("stores")
    .updateOne({ slug: "linen" }, { $set: { developmentPlan: "basic" } });
  for (const [template, layout] of [
    ["eclipse", "immersive"],
    ["prism", "editorial"],
  ]) {
    const state = await call("/api/seller/website", seller.token);
    await call("/api/seller/website/publish", seller.token, {
      revision: state.revision,
      draft: { ...state.draft, template },
    });
    await page.goto(root + "/account");
    await page.locator("[data-layout=" + layout + "] .ca-hero").waitFor();
    await capture("customer-" + template, 1024);
    await capture("customer-" + template, 390);
  }
  await button("Customer menu").click();
  await page.keyboard.press("Escape");
  await button("Customer menu").click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL(root);
  await page.goto(tracking);
  await page.waitForURL("**/signin?returnTo=" + tracking.slice(web.length));
  assert.equal(await page.getByText(/22 High Street/).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS customer profile, avatar, saved addresses, checkout, seller shipping, tracking, filters, buy again, templates, logout and seven viewport widths",
  );
};
