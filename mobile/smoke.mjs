// Run after npm run build. Browser requests are fulfilled from dist or from
// this isolated API. No account, order or browser traffic goes to Render.
import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import { resolve, extname, sep } from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { mkdir } from "node:fs/promises";

const port = Number(process.env.RELEASE_TEST_PORT);
assert.ok(Number.isInteger(port) && port > 0 && port < 65536, "Provide a disposable MongoDB port");
const source = resolve(process.env.SELLER_TEST_SERVER || "../../server");
const load = file => import(pathToFileURL(resolve(source, file)).href);
const mongoose = createRequire(resolve(source, "package.json"))("mongoose");
const api = "https://inspire-server-staging-hjn5.onrender.com";
const dist = resolve("dist");
const screenshots = process.env.SELLER_SCREENSHOTS;
if (screenshots) await mkdir(screenshots, {recursive:true});
Object.assign(process.env, {
  DOTENV_CONFIG_PATH: "/dev/null", NODE_ENV:"development", JWT_SECRET:randomUUID(), DEV_PLAN_SWITCHING: "true",
  GOOGLE_OAUTH_CLIENT_ID:"fixture", GOOGLE_OAUTH_CLIENT_SECRET:"fixture", CLIENT_BASE_URL:"http://localhost:8080",
});
const { app } = await load("server.js");
const { persistOrder } = await load("services/inventory.js");
const { User, Store } = mongoose.models;
let browser, server, page;
const errors = [];
async function capture(name) {
  if (screenshots) await page.screenshot({ path:resolve(screenshots, name + ".png") });
}
try {
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/phone_ui_" + randomUUID().replaceAll("-", ""));
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  server = await new Promise(resolve => { const s = app.listen(0,"127.0.0.1",() => resolve(s)); });
  const root = "http://127.0.0.1:" + server.address().port;
  const password = randomUUID();
  const owner = await User.create({email:"shop@example.test",password});
  const store = await Store.create({name:"Fern & Finch",slug:"fern-finch",ownerId:owner.id,developmentPlan:"premium",sellerCategories:["Bags"]});
  const order = () => persistOrder({
    storeId: store._id, checkoutRequestId:randomUUID(), checkoutType:"guest", paymentMethod:"cod",
    address:{name:"Sample Buyer",phone1:"5555555555",address:"Sample street",city:"Chennai",pincode:"600001"},
    items:[{productId:new mongoose.Types.ObjectId(),name:"Linen tote",price:599,quantity:1}], totalAmount:599,
  });
  browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined });
  page = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, serviceWorkers:"block" });
  page.setDefaultTimeout(9000);
  page.on("pageerror", e => errors.push(e.message.slice(0,120)));
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    try {
      if (url.origin === api) {
        const response = await route.fetch({url:root + url.pathname + url.search, maxRedirects:0, timeout:32000});
        if (response.status() >= 400) console.log("API",response.status(),url.pathname);
        return await route.fulfill({response});
      }
      if (url.origin !== "https://localhost") return await route.abort();
      const path = resolve(dist, "." + (extname(url.pathname) ? url.pathname : "/index.html"));
      if (path.startsWith(dist + sep)) return await route.fulfill({path});
      await route.abort();
    } catch { await route.abort().catch(() => {}); }
  });
  // Simulate system bars reported by Capacitor independently of CSS env().
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      document.documentElement.style.setProperty("--safe-area-inset-top","44px");
      document.documentElement.style.setProperty("--safe-area-inset-bottom","34px");
    });
  });
  await page.goto("https://localhost/");
  await page.locator('input[type=email]').fill(owner.email);
  await page.locator('input[type=password]').fill(password);
  await page.locator("button[type=submit]").click();
  await page.getByRole("heading",{name:"Overview",exact:true}).waitFor();
  await page.waitForTimeout(650);
  await capture("home");
  console.log("Signed in, store overview visible");
  const robot = page.locator(".sg-robot:visible");
  const assistant = page.locator("#seller-assistant");
  async function insideSafeArea(selector, top=44, bottom=34, side=0) {
    const items=page.locator(selector);
    await items.first().waitFor();
    const {width,height}=page.viewportSize();
    for(const item of await items.all()) {
      if (!await item.isVisible()) continue;
      const r=await item.boundingBox();
      assert.ok(r.y >= top-1 && r.y+r.height <= height-bottom+1 && r.x >= side-1 && r.x+r.width <= width-side+1,
        selector + " beyond safe area " + JSON.stringify(r));
    }
  }
  async function checkGallery() {
    await page.getByRole("button",{name:"View demo"}).first().click();
    const dialog=page.locator(".tg-modal[open]");
    for(const [width,height,side] of [[390,844,0],[320,568,0],[844,390,42]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(n=>{
        for(const side of ["left","right"]) document.documentElement.style.setProperty("--safe-area-inset-"+side,n+"px");
      },side);
      await page.waitForTimeout(300);
      await insideSafeArea('.tg-modal[open] > header button, .tg-modal[open] > footer button',44,34,side);
      assert.ok(await dialog.locator(".tg-screen").first().evaluate(el => el.clientHeight>=90));
      assert.equal(await page.locator(".phone-tabs").isVisible(),false);
      await capture("demo-"+width);
    }
    await dialog.getByRole("button",{name:"Cancel preview"}).click();
    await page.evaluate(()=>["left","right"].forEach(side=>document.documentElement.style.removeProperty("--safe-area-inset-"+side)));
    await page.setViewportSize({width:390,height:844});
    await page.getByRole("button",{name:"Compare templates"}).click();
    await insideSafeArea(".tg-modal[open] > header button, .tg-modal[open] > footer button");
    await dialog.getByRole("button",{name:"Done",exact:true}).click();
    console.log("Template navigation and actions clear native bars on small screens and rotation");
  }
  async function checkPreview() {
    await checkGallery();
    const banner = page.locator('[data-editor="hero"]');
    const headline = banner.locator("input[maxlength='150']").first();
    await banner.locator("input[type=checkbox]").first().check();
    await headline.fill("Private summer collection");
    await headline.evaluate(el => {el.blur(); el.scrollIntoView({block:"center",behavior:"instant"});});
    await page.waitForTimeout(250);
    // The local editor has per-field preview in addition to the released full draft view.
    if (await banner.locator(".fe-eye").count()) {
      await banner.locator(".fe-eye:visible").first().click();
      await page.locator(".fe-quick .fe-back").waitFor();
      await insideSafeArea(".fe-quick .fe-back,.fe-quick .tg-screen");
      await capture("quick");
      await page.locator(".fe-quick .fe-back").click();
      await page.locator(".fe-quick").waitFor({state:"detached"});
      await headline.evaluate(el => {el.blur(); el.scrollIntoView({block:"center",behavior:"instant"});});
      await page.waitForTimeout(350);
      console.log("Per-field quick preview clear of system bars");
    }
    const y = await page.evaluate(() => scrollY);
    const trigger = page.locator("[data-editor-toolbar]").getByRole("button",{name:"Preview",exact:true});
    await capture("website");
    await trigger.click();
    const modal = page.locator(".draft-preview");
    const screen = modal.locator(".tg-screen");
    const title = screen.getByText("Private summer collection",{exact:true}).first();
    await title.waitFor();
    await page.waitForTimeout(850);
    await insideSafeArea(".draft-head button,.draft-controls button,.draft-preview .tg-screen");
    await capture("preview");
    await page.setViewportSize({width:844,height:390});
    await page.waitForTimeout(300);
    await insideSafeArea(".draft-head button,.draft-controls button,.draft-preview .tg-screen");
    await capture("draft-landscape");
    await page.setViewportSize({width:390,height:844});
    await page.waitForTimeout(300);
    await modal.locator(".sg-robot").click();
    await page.getByRole("button",{name:"Guide me on this page"}).click();
    await modal.getByText("Got it").click();
    for (const [device,width] of [["Tablet",768],["Desktop",1200],["Mobile",390]]) {
      await modal.getByRole("button",{name:device+" preview"}).click();
      assert.equal(await screen.locator(".tg-window").evaluate(el=>el.offsetWidth),width);
    }
    await modal.locator('[aria-label="Preview page"]').selectOption("product");
    await modal.locator(".draft-item select").waitFor();
    assert.match(await screen.innerText(),/Canvas bag/);
    await modal.locator('[aria-label="Preview page"]').selectOption("about");
    await modal.locator(".draft-back").click();
    await modal.waitFor({state:"detached"});
    await page.waitForTimeout(300);
    assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 4,"Back to editing should restore scroll");
    assert.equal(await headline.inputValue(),"Private summer collection");
    await trigger.click();
    await title.waitFor();
    const rect = await title.boundingBox();
    await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
    await modal.waitFor({state:"detached"});
    await page.waitForFunction(()=>document.activeElement?.getAttribute("data-editor")==="hero");
    assert.equal(await headline.inputValue(),"Private summer collection");
    await page.locator("[data-editor-toolbar]").getByRole("button",{name:"Save draft"}).click();
    await page.getByText("Draft saved privately").waitFor();
    console.log("Draft preserved, help, product, page, device controls, scroll and tap-to-edit verified");
  }
  async function checkPreference() {
    await page.locator('#seller-assistant[aria-checked=true]:enabled').waitFor();
    await capture("settings");
    await assistant.click();
    await page.locator('#seller-assistant[aria-checked=false]:enabled').waitFor();
    await robot.waitFor({state:"detached"});
    // Simulate the account changing from another device while this app is paused.
    await User.updateOne({_id:owner.id}, {$set:{sellerHelpEnabled:true}});
    await page.evaluate(() => window.dispatchEvent(new Event("seller-resume")));
    await robot.waitFor();
    await assistant.click();
    await page.locator('#seller-assistant[aria-checked=false]:enabled').waitFor();
    await page.reload();
    await page.locator('#seller-assistant[aria-checked=false]:enabled').waitFor();
    assert.equal(await robot.count(),0);
    await page.locator('.swalk-start').first().click();
    await page.locator('[data-walk-current]').first().waitFor();
    await page.getByRole("button",{name:"Exit guide"}).click();
    assert.equal(await robot.count(),0);
    await assistant.click();
    await robot.waitFor();
    console.log("Assistant off, account sync on resume, reload, manual tour and re-enable verified");
  }
  await robot.click();
  await page.locator(".sg-chat .sg-questions").getByText("Customize my website",{exact:true}).click();
  assert.equal(await page.locator(".sg-go").getAttribute("href"),"/dashboard/website");
  await page.locator(".sg-compose input[aria-label='Seller question']").fill("How do I add a category?");
  await page.locator(".sg-compose input[aria-label='Seller question']").press("Enter");
  await page.locator(".sg-exchange").nth(1).waitFor();
  await capture("assistant");
  await page.keyboard.press("Escape");
  await page.locator(".sg-chat").waitFor({state:"detached"});
  await page.locator(".phone-bell").click();
  await page.getByText("Your first order will appear here.").waitFor();
  await page.locator(".phone-sheet").getByRole("button",{name:"Close",exact:true}).click();
  await page.locator(".phone-sheet").waitFor({state:"detached"});
  await page.waitForTimeout(600);
  const created = await order();
  await page.locator(".phone-banner").waitFor({timeout:4400});
  await capture("new-order");
  await page.locator(".phone-banner a").click();
  await page.getByText("Shipping information",{exact:true}).waitFor();
  await robot.waitFor();
  assert.equal(new URL(page.url()).searchParams.get("order"),created.order.id);
  await page.locator('.phone-bell[aria-label$="0 unread"]').waitFor();
  console.log("New order appeared, opened matching shipping details and marked read");
  await page.reload();
  await page.getByText("Shipping information",{exact:true}).waitFor();
  await page.evaluate(() => window.dispatchEvent(new Event("seller-pause")));
  await order();
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".phone-banner").count(),0);
  await page.evaluate(() => window.dispatchEvent(new Event("seller-resume")));
  await page.locator('.phone-bell[aria-label$="1 unread"]').click();
  await page.getByRole("button",{name:"Mark all as read"}).click();
  await page.getByText("You’re caught up").waitFor();
  await page.locator(".phone-sheet").getByRole("button",{name:"Close",exact:true}).click();
  await page.locator(".phone-sheet").waitFor({state:"detached"});
  console.log("Session restored, missed orders recovered and marked read");
  for (const name of ["Products","Website","Customers","Payments","Marketing","Reviews","Analytics","AI Studio","Settings","Billing"]) {
    if (["Products","Website"].includes(name)) await page.locator(".phone-tabs").getByText(name,{exact:true}).click();
    else {
      await page.locator(".phone-tabs button").click();
      if (name==="Customers") { await page.waitForTimeout(600); await capture("tools"); }
      await page.locator(".phone-tools").getByText(name,{exact:true}).click();
    }
    await page.waitForTimeout(550);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    const heading = await page.locator(".sd-content h2, .sd-content h1").first().innerText();
    console.log(name,heading,"width",width);
    assert.ok(width<=390);
    await insideSafeArea(".phone-tabs > *");
    await robot.waitFor();
    if (name === "Settings") await checkPreference();
    if (name === "Website") await checkPreview();
    if (name === "Products") {
      await page.getByRole("button",{name:"Add product",exact:true}).click();
      await page.getByRole("button",{name:"Save product",exact:true}).waitFor();
      await page.locator('input[name=name]').fill("Canvas bag");
      await page.locator('#product-category').selectOption({label:"Bags"});
      await page.locator('input[name=basePrice]').fill("499");
      await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
      await page.waitForTimeout(320);
      const save=page.getByRole("button",{name:"Save product",exact:true});
      const button=await save.boundingBox();
      assert.ok(button.y+button.height <= (await page.locator(".phone-tabs").boundingBox()).y);
      await save.click();
      await page.getByText("Canvas bag",{exact:true}).first().waitFor();
      await page.reload({waitUntil:"domcontentloaded"});
      await page.getByText("Canvas bag",{exact:true}).first().waitFor();
      console.log("Product saved and persisted across reload");
    }
  }
  await page.locator(".sd-account button[aria-label='Sign out']").click();
  await page.locator('input[type=email]').waitFor();
  await page.goto("https://localhost/dashboard/orders");
  await page.locator('input[type=email]').waitFor();
  assert.deepEqual(errors,[]);
  console.log("Signed out and protected dashboard confirmed");
} catch(e) {
  if (page) {
    console.log("Route",new URL(page.url()).pathname,errors);
    await capture("failed");
  }
  throw e;
} finally {
  await browser?.close();
  server?.closeAllConnections();
  if (server) await new Promise(resolve => server.close(resolve));
  if (mongoose.connection.readyState===1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
