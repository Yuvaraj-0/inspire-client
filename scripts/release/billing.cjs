const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
module.exports = async function verify({ api, web, call, newContext, viewport, stateFile, secret }) {
  const password = randomUUID(), aEmail = "a@example.test";
  const a = await call("/auth/register", null, { email: aEmail, password });
  await call("/api/store", a.token, { name: "Fresh Shop", slug: "fresh-shop" });
  await call("/api/seller/products", a.token, { name: "Brush", basePrice: 70, category: "tools" });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(9e3);
  await page.route(/^https:/, (route) => route.abort());
  await page.addInitScript(() => {
    window.Razorpay = class {
      constructor(opts) {
        this.opts = opts;
        window.testCheckout = this;
      }
      open() {
        window.openCount = (window.openCount || 0) + 1;
      }
      on(event, fn) {
        this.failure = fn;
      }
      close() {
        this.opts.modal.ondismiss();
      }
    };
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(web + "/dashboard/billing", { waitUntil: "domcontentloaded" });
  await page.waitForURL("**/signin?returnTo=/dashboard/billing");
  await page.locator("input[type=email]").fill(aEmail);
  await page.locator("input[type=password]").fill(password);
  await button("Sign In").click();
  await page.getByText("Basic · ₹299/month").waitFor();
  assert.equal(await button("Try Premium for free").count(),0);
  assert.equal(await page.getByText(/Development mode/).count(),0);
  await button("Upgrade to Basic").click();
  await page.waitForFunction(() => window.openCount === 1);
  assert.equal(await page.evaluate(() => window.testCheckout.opts.subscription_id), "sub_fixture");
  await page.evaluate(() => window.testCheckout.close());
  await button("Resume checkout").waitFor();
  await button("Resume checkout").click();
  await page.waitForFunction(() => window.openCount === 2);
  await page.evaluate(() => window.testCheckout.failure());
  await page.getByRole("alert").getByText(/Payment failed/).waitFor();
  assert.equal((await page.reload()).status(), 200);
  await button("Resume checkout").click();
  await page.waitForFunction(() => window.openCount === 1);
  await page.evaluate(() => window.testCheckout.opts.handler({}));
  await page.getByText("Awaiting payment confirmation").waitFor();
  await page.getByText("Free plan", { exact: true }).waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  const current_end = Math.floor(Date.now() / 1e3) + 86400;
  require("node:fs").writeFileSync(stateFile, JSON.stringify({ status: "active", current_end }));
  const body = JSON.stringify({ event: "subscription.activated", payload: { subscription: { entity: { id: "sub_fixture", plan_id: "plan_fixture", status: "active", current_end } } } });
  const signature = require("node:crypto").createHmac("sha256", secret).update(body).digest("hex");
  assert.equal((await fetch(api + "/api/billing/webhook", { method: "POST", headers: { "Content-Type": "application/json", "x-razorpay-signature": signature }, body })).status, 200);
  await page.getByRole("heading", { name: "Basic plan" }).waitFor();
  await page.getByText("1 of 100 products").waitFor();
  await page.getByRole("link", { name: "Add a WhatsApp number in store settings" }).click();
  await page.getByLabel("WhatsApp number (optional)").fill("9876543210");
  await button("Save changes").click();
  await page.getByText("Settings saved").waitFor();
  await page.goto(web + "/s/fresh-shop");
  await page.getByRole("link", { name: /Brush/ }).click();
  await button("Add to cart").click();
  await button("Order on WhatsApp").waitFor();
  let target;
  await page.route("https://wa.me/**", async (route) => {
    target = route.request().url();
    await route.fulfill({ contentType: "text/html", body: "Test WhatsApp handoff" });
  });
  await button("Order on WhatsApp").click();
  await page.getByText("Test WhatsApp handoff").waitFor();
  assert.equal(new URL(target).pathname, "/919876543210");
  assert.match(new URL(target).searchParams.get("text"), /Brush × 1 @ ₹70.00/);
  await page.goto(web + "/s/fresh-shop/cart");
  await button("Order on WhatsApp").waitFor();
  await page.getByText("Subtotal ₹70.00").waitFor();
  assert.deepEqual(await call("/api/seller/orders", a.token), []);
  console.log("PASS mobile/desktop billing return, dismissal, failed payment, resume after refresh, pending stays Free, signed activation and polling, store settings, WhatsApp link and retained cart, no order.");
};
