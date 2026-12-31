// Run after npm run build against a disposable MongoDB. Real routes, simulated
// Android checkout and Razorpay service. All browser traffic stays local.
import { chromium } from "playwright";
import { createHmac, randomUUID } from "node:crypto";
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
  DOTENV_CONFIG_PATH: "/dev/null", NODE_ENV:"development", JWT_SECRET:randomUUID(), DEV_PLAN_SWITCHING: "false", BILLING_MODE: "sandbox",
  RAZOR_TEST_API_KEY:"rzp_test_fixture", RAZOR_KEY_SECRET:randomUUID(), RAZOR_WEBHOOK_SECRET:randomUUID(),
  RAZOR_BASIC_PLAN_ID:"plan_basic", RAZOR_PREMIUM_PLAN_ID:"plan_premium",
  GOOGLE_OAUTH_CLIENT_ID:"fixture", GOOGLE_OAUTH_CLIENT_SECRET:"fixture", CLIENT_BASE_URL:"http://localhost:8080",
});
const { app } = await load("server.js");
const { getRazorpay } = await load("routes/checkout.js");
const { User, Store } = mongoose.models;
let browser, server, page;
const errors = [];
async function capture(name) {
  if (screenshots) await page.screenshot({ path:resolve(screenshots, name + ".png") });
}
try {
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/billing_ui_" + randomUUID().replaceAll("-", ""));
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  server = await new Promise(resolve => { const s = app.listen(0,"127.0.0.1",() => resolve(s)); });
  const root = "http://127.0.0.1:" + server.address().port;
  const { plans } = await load("config/plans.js");
  const { BillingCatalog } = mongoose.models;
  const offers = Object.values(plans).map(({ id, name, price, productLimit }) =>
    ({ id, tier:id, name, price, productLimit, listed:true }));
  await BillingCatalog.create({_id:"monthly", revision:7, items:offers});
  const rp = getRazorpay();
  const subscriptions = new Map();
  rp.plans.fetch = async id => ({ id, period:"monthly", interval:1,
    item:{currency:"INR",amount:plans[id.slice(5)].price * 100} });
  rp.subscriptions.create = async params => {
    const entity={...params,id:"sub_" + randomUUID().replaceAll("-",""),status:"created"};
    subscriptions.set(entity.id, entity);
    return entity;
  };
  rp.subscriptions.fetch = async id => structuredClone(subscriptions.get(id));
  rp.subscriptions.all = async () => ({items:[...subscriptions.values()]});
  async function activate(id) {
    const entity=subscriptions.get(id);
    Object.assign(entity,{status:"active",current_end:Math.floor(Date.now()/1000)+86400});
    const body = JSON.stringify({event:"subscription.activated",payload:{subscription:{entity}}});
    const signature = createHmac("sha256",process.env.RAZOR_WEBHOOK_SECRET).update(body).digest("hex");
    const result = await fetch(root+"/api/billing/webhook",{method:"POST",body,
      headers:{"content-type":"application/json","x-razorpay-signature":signature}});
    assert.equal(result.status,200);
  }
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  for (const tier of ["basic","premium"]) {
    const {name,price} = plans[tier];
    const password=randomUUID(), email=tier+"@example.test";
    const owner=await User.create({email,password});
    await Store.create({name:tier, slug:"store-"+tier,ownerId:owner.id});
    const createdBefore = subscriptions.size;
    const calls = [], requests = [], opened = [];
    const outcomes = ["cancelled","failure","submitted"];
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});
    page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", e=>errors.push(e.name));
    await context.route("**/*",async route=>{
      const url=new URL(route.request().url());
      try {
        if(url.origin===api) {
          if(url.pathname.startsWith("/api/billing/subscribe/")) requests.push(url.pathname);
          const response=await route.fetch({url:root+url.pathname+url.search,maxRedirects:0});
          return await route.fulfill({response});
        }
        if(url.origin==="https://localhost") {
          const file = resolve(dist, "." + (extname(url.pathname) ? url.pathname : "/index.html"));
          if(file.startsWith(dist+sep)) return await route.fulfill({path:file});
        }
        await route.abort();
      } catch { await route.abort().catch(()=>{}); }
    });
    await page.exposeFunction("openNative", async options=>{
      calls.push(options);
      const status=outcomes.shift();
      if (status==="failure") throw Error("fixture failure");
      return {status};
    });
    await page.exposeFunction("openBrowser",()=>opened.push("browser"));
    await page.addInitScript(()=>{
      window.androidBridge={};
      window.open=window.openBrowser;
      window.Capacitor={
        PluginHeaders:["SellerBilling","Browser","App","Network","Keyboard"].map(name=>({
          name,methods:["open","clear","getLaunchUrl","addListener","removeListener"].map(method=>({
            name:method,rtype:method==="addListener"?"callback":"promise",
          })),
        })),
        nativeCallback:()=>"1",
        nativePromise:async (plugin,method,options)=>{
          if (method==="open") return plugin==="SellerBilling" ? window.openNative(options) : window.openBrowser();
        },
      };
    });
    await page.goto("https://localhost/");
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("button[type=submit]").click();
    await page.getByRole("heading",{name:"Overview",exact:true}).waitFor();
    if (tier==="basic") await page.getByText("Manage billing",{exact:true}).click();
    else {
      await page.locator(".phone-tabs button").click();
      await page.locator(".phone-tools").getByText("Billing",{exact:true}).click();
    }
    const card=page.locator('.bp-card[data-tier="'+tier+'"]');
    const button=card.getByRole("button",{name:"Upgrade to "+name});
    await button.waitFor();
    assert.equal(new URL(page.url()).pathname,"/dashboard/billing");
    assert.equal(calls.length,0);
    await button.evaluate(el=>{el.click();el.click()});
    await card.getByText(/Checkout closed/).waitFor();
    assert.equal(calls.length,1);
    const resume=card.getByRole("button",{name:"Resume checkout"});
    await resume.click();
    await card.getByText(/could not complete checkout/).waitFor();
    await resume.click();
    await card.getByText("Awaiting payment confirmation").waitFor();
    await page.getByText("Free plan",{exact:true}).first().waitFor();
    assert.equal(calls.length,3);
    assert.equal(subscriptions.size,createdBefore+1);
    const id=calls[0].subscriptionId;
    assert.equal(subscriptions.get(id).plan_id,"plan_"+tier);
    for (const call of calls) {
      assert.equal(call.subscriptionId,id);
      assert.equal(call.name,name);
      assert.equal(call.amount,price*100);
      assert.deepEqual(Object.keys(call).sort(),["amount","key","name","subscriptionId"]);
    }
    assert.deepEqual(requests,Array(3).fill("/api/billing/subscribe/"+tier+"/7"));
    assert.deepEqual(opened,[]);
    await activate(id);
    await card.getByText("Current plan",{exact:true}).waitFor();
    await page.reload();
    await card.getByText("Current plan",{exact:true}).waitFor();
    assert.deepEqual(errors,[]);
    console.log(name,"passed: correct plan and price, double tap, cancel, failure, resume, webhook and refresh");
    await context.close();
    page=undefined;
  }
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

