const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

module.exports = async function verifyCheckout({ web, call, newContext, viewport, mongoose }) {
  const password = randomUUID(), email = "customer@example.test";
  const seller = await call("/auth/register", null, { email:"owner@example.test", password });
  const buyer = await call("/auth/register", null, { email, password });
  await call("/api/store", seller.token, { name:"Linen House", slug:"linen-house" });
  await call("/api/seller/products", seller.token, { name:"Weekend shirt", category:"shirts", basePrice:900,
    variants:[{color:"Midnight",colorHex:"#16213a",sizes:[{size:"M",price:795,stock:4}]}] });

  const account = viewport.width === 390 || viewport.width === 1280;
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(8000);
  const root = web + "/s/linen-house";
  const button = name => page.getByRole("button",{name,exact:true});
  const fill = (name, value) => page.getByLabel(name).fill(value);
  async function capture(name) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " overflows");
    if (process.env.STYLE_CAPTURE) await page.screenshot({path:process.env.STYLE_CAPTURE+"/"+name+viewport.width+".jpg", fullPage:true, quality:84});
  }
  await page.goto(root);
  await page.getByRole("link", {name:/Weekend shirt/}).click();
  await button("Add to cart").click();
  await page.getByRole("link",{name:"Checkout",exact:true}).click();
  await page.getByText("Midnight / M").waitFor();
  await capture("checkout");
  await fill("Full name","Avery Dev");
  await fill("Phone number","9876543210");
  await fill("Delivery address","12 River Lane");
  await fill("City","Chennai");
  await fill("State","Tamil Nadu");
  await fill("Postal code","600001");
  await page.getByText("Additional details (optional)").click();
  await fill("Landmark","Blue gate");
  await fill("Alternative phone","9876543211");
  await fill("Delivery instructions","Please ring the bell");
  if (account) {
    await page.getByRole("link", {name:"Sign in",exact:true}).click();
    await page.waitForURL("**/signin?returnTo=/s/linen-house/checkout");
    // The checkout also has an email input. Wait for the sign-in screen to finish mounting.
    await button("Sign In").waitFor();
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill("wrong-password");
    await button("Sign In").click();
    await page.getByText("Invalid email or password", { exact:true }).waitFor();
    await page.locator("input[type=password]").fill(password);
    await button("Sign In").click();
    await page.waitForURL(root+"/checkout");
    await page.getByText(/Signed in as/).waitFor();
    assert.equal(await page.getByLabel("Email address").inputValue(),email);
    assert.equal(await page.getByLabel("Delivery address").inputValue(),"12 River Lane");
    assert.equal(await page.getByLabel("Landmark").inputValue(),"Blue gate");
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("store-checkout-sign-in")),null);
    await page.getByText("Midnight / M").waitFor();
  } else {
    await fill("Email address","bad");
    await button("Place order").click();
    await page.getByText("Enter a valid email address.").waitFor();
    await fill("Email address",email);
  }
  await button("Place order").click();
  await page.getByRole("heading",{name:"Order confirmed"}).waitFor();
  await page.getByText("Pay ₹795.00 on delivery.").waitFor();
  await capture("receipt");
  const orders = await mongoose.connection.collection("orders").find({}).toArray();
  assert.equal(orders.length,1);
  assert.equal(orders[0].customer.normalizedEmail,email);
  assert.equal(orders[0].address.deliveryInstructions,"Please ring the bell");
  assert.equal(orders[0].address.phone2,"9876543211");
  assert.equal(orders[0].userId?.toString() ?? null,account ? buyer.user.id : null);
  assert.equal(orders[0].checkoutType,account ? "authenticated" : "guest");
  await page.reload();
  await page.getByText("Your cart is empty.").waitFor();
  assert.equal(await page.getByText("12 River Lane").count(),0);
  console.log("PASS checkout, accurate variant total, ownership and private confirmation", viewport.width);
};
