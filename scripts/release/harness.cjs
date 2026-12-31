const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { chromium } = require('playwright');
const { createRequire } = require('node:module');
const server = path.resolve(__dirname, '../../../server');
const mongoose = createRequire(path.join(server, 'package.json'))('mongoose');
const webPort = Number(process.env.RELEASE_WEB_PORT || 5173);
const api = 'http://127.0.0.1:31287', web = 'http://localhost:' + webPort;

// Share one headless process. Cookies, storage and permissions stay isolated in fresh contexts.
let browser;
async function run(test, width, { photoUploads = true, developmentPlans = false, localImages = false, domainProvider = false, partner = false, guideAI = false } = {}) {
  assert.ok(path.isAbsolute(process.env.RELEASE_DIST || ''), 'Supply an absolute path to the production fixture build');
  const port = Number(process.env.RELEASE_TEST_PORT);
  assert.ok(Number.isInteger(port) && port > 0 && port < 65536, 'Supply a disposable MongoDB port');
  const db = 'mongodb://127.0.0.1:' + port + '/release_browser_' + randomUUID().replaceAll('-', '');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'release-provider-'));
  const stateFile = path.join(dir, 'state.json'), secret = randomUUID();
  let preview, child;
  console.log('Checking', test.name || 'journey', width);
  try {
    await mongoose.connect(db);
    await fs.writeFile(stateFile, '{}');
    const env = {
      ...(guideAI && { FIXTURE_GUIDE: 'true', AI_ENABLED:'true', OPENAI_MODEL:'fixture', OPENAI_API_KEY:randomUUID() }),
      ...(partner && { API_ORIGIN: api, RAZORPAY_PARTNER_MODE: 'test', RAZORPAY_PARTNER_CLIENT_ID: 'fixture',
        RAZORPAY_PARTNER_CLIENT_SECRET: 'partner-fixture-only', RAZORPAY_PARTNER_WEBHOOK_SECRET: randomUUID(),
        RAZORPAY_PARTNER_TOKEN_KEY: require('node:crypto').randomBytes(32).toString('base64') }),
      ...(developmentPlans && { NODE_ENV: 'development', DEV_PLAN_SWITCHING: 'true' }),
      ...(domainProvider && { FIXTURE_DOMAIN: 'true', DODOMAIN_SECRET_KEY: 'dd_sk_fixture',
        STOREFRONT_VERCEL_TOKEN: 'fixture', STOREFRONT_VERCEL_PROJECT: 'fixture' }),
      SELLER_SUPPORT_EMAIL: 'developer@example.test', SELLER_SUPPORT_WHATSAPP_USERNAME: 'developer.test', SELLER_SUPPORT_WHATSAPP: '+12025550119', SELLER_SUPPORT_PHONE: '+12025550118',
      PATH: process.env.PATH, DOTENV_CONFIG_PATH: '/dev/null', MONGODB_URI: db,
      ...(localImages && { NODE_ENV:'development', IMAGE_STORAGE:'local', PORT:'31287', BIND_HOST:'127.0.0.1' }),
      ...(photoUploads && { CLOUDINARY_CLOUD_NAME: 'fixture', CLOUDINARY_API_KEY: 'fixture', CLOUDINARY_SECRET: 'fixture' }),
      CLIENT_BASE_URL: web,
      ...(process.env.STOREFRONT_ONLY === '1' && { PUBLIC_STOREFRONT_URL: web }),
      JWT_SECRET: randomUUID(), PLATFORM_MFA_KEY: randomUUID(), GOOGLE_OAUTH_CLIENT_ID: 'test', GOOGLE_OAUTH_CLIENT_SECRET: 'test',
      RAZOR_WEBHOOK_SECRET: secret, RAZOR_BASIC_PLAN_ID: 'plan_fixture', RAZOR_TEST_API_KEY: 'rzp_test_fixture',
      RAZOR_KEY_SECRET: randomUUID(), FIXTURE_STATE: stateFile,
    };
    async function restartApi(rotateKey = false) {
      if (child) {
        const exited = once(child, 'exit');
        child.kill();
        await exited;
      }
      if (rotateKey) env.JWT_SECRET = randomUUID();
      child = fork(path.join(__dirname, 'api.mjs'), [], { cwd: server, env });
      await Promise.race([once(child, 'message'), once(child, 'exit').then(() => { throw Error('Fixture API exited'); })]);
    }
    await restartApi();
    const { preview: serve } = await import('vite');
    preview = await serve({ root: path.resolve(__dirname, '../..'), build: { outDir: process.env.RELEASE_DIST },
      preview: { host: 'localhost', port: webPort, strictPort: true } });
    browser ??= await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
    async function call(route, token, data) {
      const res = await fetch(api + route, { method: data ? 'POST' : 'GET', headers: {
        'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}),
      }, body: JSON.stringify(data) });
      assert.ok(res.ok, route + ' ' + res.status);
      return res.json();
    }
    async function newContext(options) {
      const context = await browser.newContext({ ...options, serviceWorkers: 'block' });
      await context.route('**/*', route => {
        const origin = new URL(route.request().url()).origin;
        return origin === api || origin === web ? route.continue() : route.abort();
      });
      return context;
    }
    await test({ api, web, partnerWebhook: env.RAZORPAY_PARTNER_WEBHOOK_SECRET, mongoose, stateFile, secret, newContext, call, restartApi, viewport: { width, height: 900 } });
  } finally {
    if (browser) await Promise.all(browser.contexts().map(context => context.close()));
    if (preview) await preview.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'exit'); child.kill(); await closed;
    }
    if (localImages && mongoose.connection.readyState === 1) {
      // Only remove files belonging to stores created by this disposable fixture.
      for (const { _id } of await mongoose.connection.collection('stores').find({}, { projection:{ _id:1 } }).toArray()) {
        assert.match(String(_id), /^[0-9a-f]{24}$/);
        for (const folder of ['stores','nextlevell-products']) {
          await fs.rm(path.join(server,'.local-uploads',folder,String(_id)), { recursive:true, force:true });
        }
      }
    }
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const runGuide = () => run(require('./seller-guide.cjs'), 1280, { partner:true, domainProvider:true, guideAI:true });
(async () => {
  if (process.env.DESIGN_ONLY === '1') {await run(require('./design.cjs'),1280,{developmentPlans:true,localImages:true,photoUploads:false});return}
  if (process.env.RETURNS_ONLY === '1') {
    await run(require('./returns.cjs'),1280,{developmentPlans:true});
    return;
  }
  if (process.env.FIELD_ONLY === '1') {
    await run(require('./field-preview.cjs'), 1280, {developmentPlans:true});
    return;
  }
  if (process.env.WALK_ONLY === '1') {
    for (const width of [1280, 320]) await run(require('./walkthrough.cjs'), width, {developmentPlans:true, partner:true});
    return;
  }
  if (process.env.GUIDE_ONLY === '1') {
    await runGuide();
    return;
  }
  if (process.env.COURIER_ONLY === '1') {
    for (const width of [320, 1280]) await run(require('./courier.cjs'), width);
    await run(require('./development-plans.cjs'), 390, { developmentPlans: true });
    await run(require('./account.cjs'), 1280, { developmentPlans: true });
    return;
  }
  if (process.env.PARTNER_ONLY === '1') {
    for (const width of [320, 1280]) await run(require('./partner.cjs'), width, { developmentPlans: true, partner: true });
    await run(require('./partner.cjs'), 390, { developmentPlans: true });
    return;
  }
  if (process.env.DOMAIN_CONNECT_ONLY === '1') {
    for (const width of [320, 1280]) {
      await run(require('./domain-connect.cjs'), width, { developmentPlans:true, domainProvider:true });
    }
    return;
  }
  if (process.env.BRAND_ONLY === '1') {
    for (const width of [1340, 320]) {
      await run(require('./website-brand.cjs'), width, { developmentPlans:true, photoUploads:false, localImages:true });
    }
    return;
  }
  if (process.env.UPLOADS_ONLY === '1') {
    await run(require('./uploads.cjs'), 1280, { developmentPlans:true, photoUploads:false, localImages:true });
    return;
  }
  if (process.env.STOREFRONT_ONLY === '1') {
    for (const width of [360, 1280]) await run(require('./storefront.cjs'), width, { developmentPlans:true });
    return;
  }
  if (process.env.STUDIO_ONLY === '1') {
    for(const width of [390, 1280]) {
      await run(require('./studio.cjs'), width, { developmentPlans:true });
      await run(require('./website.cjs'), width, { developmentPlans:true });
    }
    return;
  }
  if (process.env.BANNER_ONLY === '1') {
    await run(require('./home-banner.cjs'), 1440, { developmentPlans: true });
    return;
  }
  if(process.env.PLATFORM_ONLY==='1'){await run(require('./platform.cjs'),1440);return;}
  if (process.env.SESSION_ONLY === '1') {
    for (const width of [390, 1280]) await run(require('./seller-session.cjs'), width, { developmentPlans: true });
    return;
  }
  if (process.env.SELLER_TOOLS_ONLY === '1') {
    for (const width of [320, 1280]) await run(require('./seller-tools.cjs'), width, { developmentPlans: true });
    await run(require('./product-photo-retry.cjs'), 1280, { photoUploads: false });
    for (const width of [320, 1280]) await run(require('./dashboard.cjs'), width, { developmentPlans: true });
    for (const width of [390, 1280]) {
      await run(require('./journey.cjs'), width);
      console.log('Seller and guest journey passed at width', width);
    }
    return;
  }
  if(process.env.CHECKOUT_ONLY==='1'){
    for(const width of [390,1280,320,768])await run(require('./checkout.cjs'),width);
    return;
  }
  if (process.env.LAYOUTS_ONLY === '1') {
    await run(require('./templates.cjs'), 1440, { developmentPlans: true });
    return;
  }
  if (process.env.TEMPLATES_ONLY === '1') {
    await run(require('./home-banner.cjs'), 1440, { developmentPlans: true });
    await run(require('./templates.cjs'), 1440, { developmentPlans: true });
    return;
  }
  if(process.env.PREMIUM_ONLY==='1'){
    for(const width of [320,1440])await run(require('./premium.cjs'),width,{developmentPlans:true})
    return
  }
  if (process.env.BILLING_CARDS_ONLY === "1" || process.env.PLANS_ONLY === "1") {
    await run(require('./billing-cards.cjs'), 1440, { developmentPlans: true });
    if (process.env.BILLING_CARDS_ONLY === "1") return;
  }
  if (process.env.PLANS_ONLY === "1") {
    await run(require('./development-plans.cjs'), 390, { developmentPlans:true });
    for (const width of [320, 1280]) await run(require("./dashboard.cjs"), width, {developmentPlans:true});
    await run(require("./billing.cjs"), 390);
    return;
  }
  if (!process.env.LOGO_ONLY && !process.env.ACCOUNT_ONLY) await run(require('./templates.cjs'), 1440, { developmentPlans: true });
  await run(require('./platform.cjs'),1440);
  for (const width of [320, 1280]) await run(require("./store-logo.cjs"), width);
  if (process.env.LOGO_ONLY === "1") return;
  await run(require('./courier.cjs'), 390);
  await run(require('./account.cjs'), 1440, { developmentPlans: true });
  if (process.env.ACCOUNT_ONLY === "1") return;
  await runGuide();
  await run(require('./seller-session.cjs'), 1280, { developmentPlans: true });
  for (const width of [320, 1280]) await run(require('./seller-tools.cjs'), width, { developmentPlans: true });
  await run(require('./product-photo-retry.cjs'), 1280, { photoUploads: false });
  await run(require('./smoke-fixture.cjs'), 1280);
  for (const width of [320, 390, 768, 1280]) {
    await run(require("./checkout.cjs"), width);
  }
  for (const width of [320, 390, 1280]) {
    await run(require("./dashboard.cjs"), width, { developmentPlans: true });
  }
  for (const width of [390, 1280]) {
    await run(require("./website.cjs"), width, { developmentPlans: true });
    await run(require("./studio.cjs"), width, { developmentPlans: true });
    await run(require('./journey.cjs'), width);
    console.log('Seller and guest journey passed at width', width);
  }
  await run(require('./cart.cjs'), 390);
  await run(require('./billing-cards.cjs'), 1440, { developmentPlans: true });
  await run(require('./billing.cjs'), 390);
  await run(require('./development-plans.cjs'), 390, { developmentPlans: true });
  await run(require('./partner.cjs'), 390, { developmentPlans: true, partner: true });
  await run(require('./partner.cjs'), 390, { developmentPlans: true });
  for(const width of [320,1440])await run(require('./premium.cjs'),width,{developmentPlans:true})
})().finally(() => browser?.close()).catch(error => {
  const frame = error.stack?.match(/(?:scripts\/release\/)[\w-]+\.cjs:\d+:\d+/)?.[0];
  const numbers = typeof error.actual === 'number' && typeof error.expected === 'number'
    ? 'expected ' + error.expected + ', received ' + error.actual : '';
  console.error(error.message.split('\n')[0], frame || '', numbers);
  process.exitCode = 1;
});
