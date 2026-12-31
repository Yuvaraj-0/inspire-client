const assert = require("node:assert/strict");
const courier = require("./courier.cjs");
const sharp = require("node:module").createRequire(
  require("node:path").resolve(__dirname, "../../../server/package.json"),
)("sharp");
module.exports = async function returns(fixture) {
  const { page, admin, token } = await courier(fixture);
  const { web, call } = fixture;
  const button = (tab, name) => tab.getByRole("button", { name, exact: true });
  async function capture(tab, name, width) {
    await tab.setViewportSize({ width, height: 915 });
    await tab.waitForTimeout(300);
    const rect = await tab.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert.ok(rect[0] <= rect[1] + 1, name + " overflow " + rect);
    const target = tab.locator(".rt").first();
    if (process.env.STYLE_CAPTURE)
      await target.screenshot({
        animations: "disabled",
        style: "header, [data-sonner-toaster],.sg-launch{visibility:hidden!important}",
        path: process.env.STYLE_CAPTURE + "/" + name + width + ".png",
      });
  }
  for (const tab of [page, admin]) {
    if (await button(tab, "Reject").isVisible()) await button(tab, "Reject").click();
  }
  await button(page, "Unlock private returns").click();
  await button(page, "Report a problem").click();
  await page.getByLabel("What happened?").fill("Bag arrived with a torn strap. Please help.");
  const photo = await sharp({ create: { width: 90, height: 90, channels: 3, background: "#2c7a80" } })
    .png()
    .toBuffer();
  await page
    .locator(".rt input[type=file]")
    .setInputFiles({ name: "strap.png", mimeType: "image/png", buffer: photo });
  for (const width of [320, 390, 768, 1280]) await capture(page, "buyer", width);
  await button(page, "Submit request").click();
  await page.getByText("Pending review", { exact: true }).waitFor();
  await button(admin, "Returns & exchanges").click();
  await admin.locator(".rt-row").first().click();
  await button(admin, "View photo 1").click();
  await admin.locator(".rt-photos img").waitFor();
  await button(admin, "Approve request").click();
  await admin.getByLabel("Reason for the buyer").fill("Damage confirmed. Please keep the bag.");
  await admin.getByLabel("Resolve without shipping back").check();
  for (const width of [1280, 768, 390, 320]) await capture(admin, "seller", width);
  await button(admin, "Confirm approve request").click();
  await button(admin, "Record repayment").click();
  await admin.getByLabel(/Receipt reference/).fill("AB21");
  await admin.getByLabel(/I collected/).check();
  await button(admin, "Confirm record repayment").click();
  await admin.getByText("Refund recorded", { exact: true }).waitFor();
  await page.reload();
  await button(page, "Unlock private returns").click();
  await page.getByText("Refund recorded", { exact: true }).waitFor();
  await capture(page, "timeline", 390);
  assert.equal((await call("/api/seller/orders", token))[0].status, "delivered");
  await admin.setViewportSize({ width: 1280, height: 900 });
  await admin.goto(web + "/dashboard/website?section=returns");
  const fields = admin.locator("[data-help=return-policy]");
  await fields.locator("input[type=checkbox]").first().check();
  await fields.locator("textarea").last().fill("Send a request before posting your return.");
  await fields.getByLabel("Configure returns & exchanges").check();
  await button(fields, "14 days for returns").click();
  await button(fields, "7 days for exchanges").click();
  await admin.setViewportSize({ width: 390, height: 915 });
  await fields.locator('[data-field="returns.returns"] .fe-eye').click();
  await admin.locator('.tg-preview [data-field-active="returns.returns"]').waitFor();
  await button(admin, "Back to editing").click();
  await admin.setViewportSize({ width: 1280, height: 915 });
  await button(admin, "Publish").click();
  await admin.waitForFunction(() => !document.querySelector("fieldset[disabled]"));
  await admin.waitForTimeout(500);
  const published = await call("/api/public/parcel-shop/website");
  assert.equal(published.returns.returns, 14);
  await page.goto(web + "/s/parcel-shop/return-policy");
  await page.getByText("Returns within 14 days", { exact: true }).waitFor();
  if (process.env.STYLE_CAPTURE)
    await page
      .locator(".rt-summary")
      .first()
      .screenshot({ path: process.env.STYLE_CAPTURE + "/policy.png" });
  const store = await call("/api/store/me", token);
  const product = (await call("/api/seller/products", token))[0];
  const initial = await call("/api/seller/website", token);
  let revision = initial.revision;
  for (const tier of ["free", "basic", "premium"]) {
    await fixture.mongoose.connection
      .collection("stores")
      .updateOne({ _id: new fixture.mongoose.Types.ObjectId(store._id) }, { $set: { manualPlan: tier } });
    const designs = initial.templateAccess[tier];
    assert.equal(designs.length, { free: 1, basic: 6, premium: 17 }[tier]);
    for (const template of designs) {
      await call("/api/seller/website/publish", token, { revision: revision++, draft: { template } });
      await page.goto(web + "/s/parcel-shop/products/" + product.id);
      const summary = page.locator(".rt-policy summary").first();
      await summary.waitFor();
      assert.ok((await summary.innerText()).toLowerCase().includes("14 days"), template);
      assert.equal(await page.locator(".sf").getAttribute("data-template"), template);
      await summary.focus();
      await page.keyboard.press("Enter");
      await page.locator(".rt-policy a").first().waitFor();
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        template + " overflow",
      );
    }
  }
  const email = "shopper@example.test",
    password = require("node:crypto").randomUUID();
  const buyer = await call("/auth/register", null, { email, password });
  const order = await call("/api/public/parcel-shop/orders", buyer.token, {
    requestId: require("node:crypto").randomUUID(),
    items: [{ productId: product.id, quantity: 1 }],
    delivery: {
      name: "Sample Shopper",
      phone: "9988776655",
      email,
      address: "10 Test Street",
      city: "Chennai",
      state: "Tamil Nadu",
      pincode: "600001",
    },
  });
  const delivered = await fetch(fixture.api + "/api/seller/orders/" + order.orderId + "/status", {
    method: "PUT",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "delivered" }),
  });
  assert.ok(delivered.ok);
  await admin.goto(web + "/dashboard/products?edit=" + product.id);
  await admin.locator(".rt-fields summary").click();
  await admin.getByLabel("Product eligibility").selectOption("final");
  await button(admin, "Save product").click();
  await button(admin, "Edit").waitFor();
  assert.equal((await call("/api/seller/products", token))[0].returnRule.mode, "final");
  await page.goto(web + "/s/parcel-shop/account/orders/" + order.orderId);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await button(page, "Sign In").click();
  await button(page, "Return or exchange").click();
  await page.getByLabel("What happened?").fill("Unopened. I changed my mind.");
  await button(page, "Submit request").click();
  await button(page, "Withdraw request").click();
  await button(page, "Confirm withdraw request").click();
  await page.getByText("Update saved.").waitFor();
  await page.reload();
  await page.locator(".rt-pill", { hasText: "Withdrawn" }).waitFor();
  console.log("PASS signed-in order, product override after purchase and buyer withdrawal");
  console.log("PASS published product policies across Free 1, Basic 6, Premium 17 and keyboard disclosure");
  console.log(
    "PASS private guest report, evidence, seller decision, COD record, refresh, published policy, four widths",
  );
};
