// Build the storefront with VITE_BASE_URL=http://127.0.0.1:27972 first.
// Browser API emulation only. All writes use a fresh loopback test database.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const port = Number(process.env.RELEASE_TEST_PORT);
assert.ok(Number.isInteger(port) && port > 0 && port < 65536 && ![27017, 27288].includes(port));
const site = resolve(process.env.PWA_SITE || "dist-storefront");
const requireServer = createRequire(new URL("../../../server/package.json", import.meta.url));
const mongoose = requireServer("mongoose");
const express = requireServer("express");
const { generateVAPIDKeys } = await import(requireServer.resolve("web-push"));
const vapid = generateVAPIDKeys();
const origin = "http://127.0.0.1:27973";
Object.assign(process.env, {
  DOTENV_CONFIG_PATH: "/dev/null", NODE_ENV: "development", JWT_SECRET: randomUUID(),
  GOOGLE_OAUTH_CLIENT_ID: "fixture", GOOGLE_OAUTH_CLIENT_SECRET: "fixture", CLIENT_BASE_URL: origin,
  VAPID_SUBJECT: "mailto:test@example.test", VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey,
});
const { app } = await import("../../../server/server.js");
const { pushTransport } = await import("../../../server/services/sellerPush.js");
const { persistOrder } = await import("../../../server/services/inventory.js");
const { User, Store, SellerPush } = mongoose.models;
const messages = [];
pushTransport.send = async (_subscription, payload) => messages.push(payload);
let version = 1;
const web = express();
web.get("/seller-sw.js", async (_req, res) => res.set("Cache-Control", "no-cache").type("js")
  .send(await readFile(resolve(site, "seller-sw.js"), "utf8") + "\n// fixture " + version));
web.use(express.static(site));
web.get(/.*/, (_req, res) => res.sendFile(resolve(site, "index.html")));
const listen = (server, port) => new Promise((ok, reject) => {
  const listening = server.listen(port, "127.0.0.1", () => ok(listening)).on("error", reject);
});
let front, api, browser;
const errors = [];
const password = randomUUID();
const email = "shop@example.test";
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function fixture(ios) {
  const context = await browser.newContext({
    viewport: { width: ios ? 375 : 360, height: 812 }, isMobile: true, hasTouch: true,
    userAgent: ios ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 Version/17.6 Mobile/15E148 Safari/604.1" :
      "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0 Mobile Safari/537.36",
  });
  await context.addCookies([{ name: "techvstore_cookies", value: "rejected", url: origin }]);
  await context.route("**/*", route => route.request().url().startsWith("http://127.0.0.1:") ? route.continue() : route.abort());
  // Headless Chromium can report denial even with notifications explicitly granted.
  await context.addInitScript(subscription => {
    Object.defineProperty(Notification, "permission", { get: () => localStorage.permission || "default" });
    Notification.requestPermission = async () => (localStorage.permission = "granted");
    Object.defineProperty(navigator, "standalone", { get: () => !!sessionStorage.standalone });
    const get = () => !localStorage.subscribed ? null : {
      ...subscription, options: {}, toJSON: () => subscription,
      unsubscribe: async () => { localStorage.removeItem("subscribed"); return true; },
    };
    PushManager.prototype.subscribe = async () => { localStorage.subscribed = "true"; return get(); };
    PushManager.prototype.getSubscription = async () => get();
  }, { endpoint: "https://web.push.apple.com/" + randomUUID(), keys: {
    auth: randomBytes(16).toString("base64url"), p256dh: generateVAPIDKeys().publicKey,
  } });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(13000);
  await page.goto(origin + "/dashboard/install");
  await page.getByRole("heading", { name: "TechVStore Seller" }).waitFor();
  if (ios) await page.getByText("Install with Safari").waitFor();
  else {
    await button(page, "Install app").click();
    await page.getByText("Install with Chrome").waitFor();
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('link[rel="manifest"]').getAttribute("href"), "/seller.webmanifest");
  await page.getByRole("link", { name: "Open seller dashboard" }).click();
  await page.fill("#signin-email", email);
  await page.fill("#signin-password", password);
  await page.click("button[type=submit]");
  await button(page, "Install app").waitFor();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('link[rel="manifest"]').getAttribute("href"), "/seller.webmanifest");
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), origin + "/dashboard");
  return page;
}
async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail("Timed out waiting for state");
}
try {
  await mongoose.connect("mongodb://127.0.0.1:" + port + "/pwa_" + randomUUID().replaceAll("-", ""));
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const owner = await User.create({ email, password });
  const store = await Store.create({ ownerId: owner.id, name: "The Green Room", slug: "green-room" });
  const order = () => persistOrder({ storeId: store._id, checkoutRequestId: randomUUID(),
    paymentMethod: "cod", userId: null, checkoutType: "guest", totalAmount: 400,
    items: [{ name: "Jacket", price: 400, quantity: 1 }], address: { name: "Test buyer", phone1: "55555" } });
  api = await listen(app, 27972);
  front = await listen(web, 27973);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const page = await fixture(false);
  const cdp = await page.context().newCDPSession(page);
  const manifest = await cdp.send("Page.getAppManifest");
  assert.deepEqual(manifest.errors.filter(error => error.critical), []);
  assert.equal(JSON.parse(manifest.data).start_url, "/dashboard");
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors.map(error => error.errorId).filter(id => id !== "in-incognito"), []);
  console.log("Chromium manifest and installability checks passed in a temporary profile");
  await page.evaluate(() => {
    const prompt = new Event("beforeinstallprompt", { cancelable: true });
    prompt.prompt = async () => { window.promptShown = true; };
    window.dispatchEvent(prompt);
  });
  await button(page, "Install app").click();
  assert.ok(await page.evaluate(() => window.promptShown));
  await page.reload();
  await button(page, "Install app").waitFor();
  if (process.env.PWA_SCREEN) await page.screenshot({ path: process.env.PWA_SCREEN });
  console.log("Android install event, manifest, scope, sign-in, session restoration and mobile width passed");
  const first = await order();
  await button(page, "View order").click();
  await page.waitForURL("**/dashboard/orders?order=" + first.order.id);
  await button(page, "Close details").waitFor();
  console.log("Foreground alert and order link passed");
  await page.goto(origin + "/dashboard/settings");
  await button(page, "Enable alerts").click();
  await button(page, "Turn off alerts").waitFor();
  await page.reload();
  await button(page, "Turn off alerts").waitFor();
  const next = await order();
  await until(() => messages.length === 1);
  assert.equal(JSON.parse(messages[0]).order, next.order.id);
  const worker = page.context().serviceWorkers()[0];
  const target = await worker.evaluate(async payload => {
    // Keep simulated notifications inside the test. Exercise the actual worker handlers.
    const shown = [];
    self.registration.showNotification = async (title, options) => shown.push({ title, ...options });
    self.clients.openWindow = async url => { self.opened = url; };
    async function dispatch(type, fields) {
      let result;
      self.dispatchEvent(Object.assign(new Event(type), fields, { waitUntil(promise) { result = promise; } }));
      await result;
    }
    await dispatch("push", { data: { json: () => ({ ...JSON.parse(payload), device: "another-device" }) } });
    await dispatch("push", { data: { json: () => JSON.parse(payload) } });
    if (shown.length !== 1 || shown[0].title !== "New order") throw new Error("Wrong notification");
    await dispatch("notificationclick", { notification: { ...shown[0], close() {} } });
    return self.opened;
  }, messages[0]);
  assert.equal(target, origin + "/dashboard/orders?order=" + next.order.id);
  await button(page, "Turn off alerts").click();
  await button(page, "Enable alerts").waitFor();
  await until(async () => !await SellerPush.exists({}));
  console.log("Subscription restore, stubbed Web Push, service worker notification and click destination, unsubscribe passed");
  version++;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await page.getByText("An update is ready").waitFor();
  await page.context().setOffline(true);
  await page.reload();
  await page.getByText("You’re offline").waitFor();
  await page.context().setOffline(false);
  await page.getByText("Try again").click();
  await button(page, "Enable alerts").waitFor();
  await button(page, "Enable alerts").click();
  await button(page, "Turn off alerts").waitFor();
  await page.evaluate(() => {
    localStorage.permission = "denied";
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.getByText(/Notifications are blocked/).waitFor();
  await until(async () => !await SellerPush.exists({}));
  await page.context().close();
  console.log("Worker upgrade, offline recovery and revoked notification permission passed");
  const iphone = await fixture(true);
  await button(iphone, "Install app").click();
  await iphone.getByText("Add to Home Screen", { exact: true }).waitFor();
  assert.equal(await button(iphone, "Enable alerts").count(), 0);
  await iphone.evaluate(() => { sessionStorage.standalone = "yes"; });
  await iphone.reload();
  await button(iphone, "Enable alerts").click();
  await iphone.waitForFunction(() => !!localStorage.getItem("techvstore:seller-push"));
  await iphone.locator(".seller-web-app").waitFor({ state: "detached" });
  await iphone.goto(origin + "/dashboard/settings");
  await button(iphone, "Turn off alerts").waitFor();
  assert.equal(await button(iphone, "Install app").count(), 0);
  await button(iphone, "Sign out").click();
  await iphone.waitForURL("**/signin?returnTo=/dashboard/settings");
  await until(async () => !await SellerPush.exists({}));
  assert.equal(await iphone.evaluate(() => localStorage.token || localStorage.subscribed), undefined);
  await iphone.goto(origin + "/s/green-room");
  assert.equal(await iphone.locator('link[rel="manifest"]').count(), 0);
  assert.deepEqual(errors, []);
  console.log("Emulated iPhone Home Screen guide, standalone alerts, sign-out cleanup and storefront separation passed");
} finally {
  await browser?.close();
  for (const server of [front, api]) { server?.closeAllConnections(); server?.close(); }
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
