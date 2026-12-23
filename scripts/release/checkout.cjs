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
  let lookups = 0;
  await page.route("https://api.bigdatacloud.net/**", async route => {
    lookups++;
    const request = route.request();
    assert.equal(request.headers().authorization, undefined);
    assert.equal(request.headers().referer, undefined);
    assert.deepEqual([...new URL(request.url()).searchParams.keys()], ["latitude", "longitude", "localityLanguage"]);
    await route.fulfill({json:{countryCode:"IN", city:"Chennai", locality:"Parrys", principalSubdivision:"Tamil Nadu", postcode:"600001"}});
  });
  const locate = button("Use my current location");
  await page.evaluate(() => {
    let denied = true;
    navigator.geolocation.getCurrentPosition = (found, reject) => {
      if (denied) reject({code:1});
      else found({coords:{latitude:13.09,longitude:80.28,accuracy:20}});
      denied = false;
    };
  });
  await locate.click();
  await page.getByText(/Location permission was denied/).waitFor();
  assert.equal(lookups, 0);
  await locate.click();
  await page.getByText(/Check the delivery area/).waitFor();
  assert.equal(await page.getByLabel("City").inputValue(),"Chennai");
  assert.equal(await page.getByLabel("State").inputValue(),"Tamil Nadu");
  assert.equal(await page.getByLabel("Postal code").inputValue(),"600001");
  assert.equal(await page.getByLabel("Delivery address").inputValue(),"");
  await fill("Full name","Avery Dev");
  await fill("Phone number","9876543210");
  await fill("Delivery address","12 River Lane");
  await locate.click();
  await button("Keep my address").click();
  assert.equal(await page.getByLabel("Delivery address").inputValue(),"12 River Lane");
  assert.equal(lookups, 2);
  const share = page.getByRole("checkbox",{name:/Share my exact location/});
  assert.equal(await share.isChecked(), false);
  await share.check();
  await page.getByText(/Pin ready/).waitFor();
  await page.getByText("Additional details (optional)").click();
  await fill("Landmark","Blue gate");
  await page.getByText(/Pin ready/).waitFor({state:"detached"});
  assert.equal(await share.isChecked(), false);
  await fill("Alternative phone","9876543211");
  await fill("Delivery instructions","Please ring the bell");
  if (account) {
    await share.check();
    await page.getByText(/Pin ready/).waitFor();
    await page.getByRole("link", {name:"Sign in",exact:true}).click();
    await page.waitForURL("**/signin?returnTo=/s/linen-house/checkout");
    // The checkout also has an email input. Wait for the sign-in screen to finish mounting.
    await button("Sign In").waitFor();
    assert.doesNotMatch(await page.evaluate(()=>JSON.stringify(sessionStorage)), /deliveryPin|latitude|longitude/);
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
  assert.equal(await share.isChecked(),false);
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (_,reject) => reject({code:1});
  });
  await share.click();
  await page.getByText(/No pin will be shared/).waitFor();
  assert.equal(await share.isChecked(),false);
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = found => { window.sendPin = () =>
      found({coords:{latitude:13.09,longitude:80.28,accuracy:20}}); };
  });
  await share.check();
  assert.equal(await button("Place order").isEnabled(),false);
  await share.uncheck();
  await page.evaluate(() => window.sendPin());
  assert.equal(await share.isChecked(),false);
  const optedIn = viewport.width === 320 || viewport.width === 1280;
  if (optedIn) {
    await share.check();
    await page.evaluate(() => window.sendPin());
    await page.getByText(/Pin ready/).waitFor();
    await capture("pin");
  }
  assert.equal(lookups,2);
  await button("Place order").click();
  await page.getByRole("heading",{name:"Order confirmed"}).waitFor();
  await page.getByText("Pay ₹795.00 on delivery.").waitFor();
  await capture("receipt");
  const orders = await mongoose.connection.collection("orders").find({}).toArray();
  assert.equal(orders.length,1);
  assert.equal(orders[0].customer.normalizedEmail,email);
  assert.equal(orders[0].address.deliveryInstructions,"Please ring the bell");
  assert.equal(orders[0].address.phone2,"9876543211");
  assert.equal(orders[0].address.pincode,"600001");
  if (optedIn) {
    assert.equal(orders[0].deliveryPin.consent,true);
    assert.equal(orders[0].deliveryPin.latitude,13.09);
    assert.equal(orders[0].deliveryPin.longitude,80.28);
  } else assert.doesNotMatch(JSON.stringify(orders[0]), /deliveryPin|latitude|longitude|13\.09|80\.28/);
  assert.doesNotMatch(JSON.stringify(await call("/api/seller/orders",seller.token)), /deliveryPin|latitude|longitude/);
  assert.equal(orders[0].userId?.toString() ?? null,account ? buyer.user.id : null);
  assert.equal(orders[0].checkoutType,account ? "authenticated" : "guest");
  await page.reload();
  await page.getByText("Your cart is empty.").waitFor();
  assert.equal(await page.getByText("12 River Lane").count(),0);
  const dashboard = await (await newContext({viewport})).newPage();
  dashboard.setDefaultTimeout(8000);
  let mapsRequests = 0;
  dashboard.on("request", req => { if (req.url().startsWith("https://www.google.com/maps/")) mapsRequests++; });
  await dashboard.goto(web+"/dashboard/orders");
  await dashboard.locator("input[type=email]").fill("owner@example.test");
  await dashboard.locator("input[type=password]").fill(password);
  await dashboard.getByRole("button",{name:"Sign In",exact:true}).click();
  const details = dashboard.getByRole("button",{name:/View details/});
  await details.waitFor();
  const link = dashboard.getByRole("link",{name:"View location on Google Maps"});
  assert.equal(await link.count(),0);
  const response = dashboard.waitForResponse(r => r.request().method()==="GET" &&
    new URL(r.url()).pathname === "/api/seller/orders/"+orders[0]._id);
  await details.click();
  const detail = await (await response).json();
  assert.equal(!!detail.deliveryPin,optedIn);
  if (optedIn) {
    await link.waitFor();
    assert.equal(await link.getAttribute("href"),"https://www.google.com/maps/search/?api=1&query=13.09%2C80.28");
    assert.equal(await link.getAttribute("rel"),"noopener noreferrer");
    assert.ok(await dashboard.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.STYLE_CAPTURE) await dashboard.screenshot({path:process.env.STYLE_CAPTURE+"/orders"+viewport.width+".jpg",fullPage:true});
  } else assert.equal(await link.count(),0);
  assert.equal(mapsRequests,0);
  console.log("PASS checkout, customer consent, seller order map visibility, private confirmation",viewport.width,optedIn);
};
