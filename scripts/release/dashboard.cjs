const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

module.exports = async function dashboard({ web, call, newContext, viewport }) {
  const email = "dashboard@example.test", password = randomUUID();
  const { token } = await call("/auth/register", null, { email, password });
  await call("/api/store", token, { name: "Studio Nova", slug: "studio-nova" });
  for (const [name, category, basePrice] of [["Weekender", "bags", 2800], ["Linen shirt", "tops", 1240]]) {
    await call("/api/seller/products", token, { name, basePrice, category });
  }
  const products = await call("/api/seller/products", token);
  for (const [index, name] of ["Sam Avery", "Lee Reed"].entries()) {
    await call("/api/public/studio-nova/orders", null, { requestId: randomUUID(),
      delivery: { email: "guest@example.test", city: "Chennai", state:"Tamil Nadu", pincode:"600001", name, address: "15 Green Street", phone: "9876543210" }, items: [{ productId: products[index].id, quantity: 1 }] });
  }
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(7000);
  const button = name => page.getByRole("button", { name, exact: true });
  const nav = name => page.getByRole("navigation", { name: "Seller navigation" }).getByRole("link", { name }).click();
  const capture = async name => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " overflows at " + viewport.width);
    if (process.env.STYLE_CAPTURE) await page.screenshot({path:process.env.STYLE_CAPTURE + "/" + name + viewport.width + ".jpg",quality:84,fullPage:true});
  };
  await page.goto(web + "/dashboard/billing");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await button("Sign In").click();
  await button("Try Basic for free").waitFor();
  const cards = page.getByRole("article");
  assert.equal(await cards.count(), 3);
  const free = await cards.first().boundingBox(), basic = await cards.nth(1).boundingBox(), premium = await cards.last().boundingBox();
  if (viewport.width >= 768) {
    assert.ok(free.y === basic.y && basic.y === premium.y && free.x + free.width <= basic.x && basic.x + basic.width <= premium.x, "Plan cards should share a row");
  } else {
    assert.ok(free.y + free.height <= basic.y && basic.y + basic.height <= premium.y, "Plan cards should stack on phones");
  }
  await capture("billing");
  await page.getByText("Which templates can I use?").click();
  await page.getByText(/Free includes Orbit/).waitFor();
  await button("Refresh billing").click();
  await page.getByText("Billing refreshed").waitFor();
  await button("Try Basic for free").click();
  await page.getByText("2 of 100 products").waitFor();
  await button("Try Premium for free").click();
  await page.getByText("2 listed · Unlimited products").waitFor();
  const premiumCard = page.getByRole("article", { name: "Premium" });
  await premiumCard.getByRole("button", { name: /Marketing/ }).click();
  await premiumCard.getByText("Discount coupons", { exact: true }).waitFor();
  await premiumCard.getByRole("button", { name: /Marketing/ }).click();
  await page.getByText("Premium preview enabled").waitFor();
  if (process.env.STYLE_CAPTURE) {
    await page.getByText("Premium preview enabled").waitFor({state:"hidden"});
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }
  await capture("premium");
  await button("Switch to Free").click();
  await page.getByText("2 of 10 products").waitFor();
  if (viewport.width > 960) {
    await button("Collapse sidebar").click();
    await button("Expand sidebar").click();
  }
  await nav("Overview");
  await page.getByText("Recent orders").waitFor();
  await capture("overview");
  await nav("Products");
  await page.getByRole("heading", {name:"Weekender"}).waitFor();
  await capture("products");
  await page.getByLabel("Filter by category").selectOption("tops");
  await page.getByLabel("Search products").fill("week");
  await button("Clear filters").click();
  await page.getByRole("heading", {name:"Weekender"}).waitFor();
  await nav("Orders");
  await page.getByText("Sam Avery").waitFor();
  await page.getByLabel("Filter by status").selectOption("shipped");
  await button("Clear filters").click();
  await page.getByLabel("Search by customer, phone or order ID").fill("avery");
  await button("View details").click();
  await page.getByText("Order details").waitFor();
  await capture("orders");
  await nav("Settings");
  await page.getByLabel("Store slug").waitFor();
  await capture("settings");
  await nav("Website");
  await button("Orbit").waitFor();
  await capture("website");
  console.log("PASS dashboard navigation, filters, plan cards, refresh and plan switching at",viewport.width);
};
