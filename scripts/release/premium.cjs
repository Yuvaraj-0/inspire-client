const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
module.exports = async ({ web, api, call, newContext, viewport }) => {
  const password = randomUUID();
  const email = 'premium@example.test';
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { slug: 'flora', name: 'Flora Studio' });
  const item = await call('/api/seller/products', token, {
    name: 'Indigo tote',
    category: 'bags',
    basePrice: 799,
  });
  const page = await (await newContext({ viewport })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.name));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) errors.push('Console error');
  });
  page.on('response', (r) => {
    if (r.url().startsWith(api) && r.status() >= 400) errors.push(new URL(r.url()).pathname + ' ' + r.status());
  });
  page.on('request', (r) => {
    if (new URL(r.url()).hostname.endsWith('razorpay.com')) errors.push('Provider request');
  });
  page.setDefaultTimeout(7000);
  const open = (p) => page.goto(web + p, { waitUntil: 'domcontentloaded' });
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const link = (name) => page.getByRole('link', { name, exact: true });
  const fill = (label, value) => page.getByLabel(label, { exact: true }).fill(value);
  async function capture(name) {
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(width <= viewport.width, name + ' overflow ' + width + ' at ' + viewport.width);
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        path: process.env.STYLE_CAPTURE + '/' + name + viewport.width + '.jpg',
        animations: 'disabled',
        fullPage: true,
      });
  }
  await open('/dashboard/reviews');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await btn('Sign In').click();
  await link('View plans').waitFor();
  await open('/dashboard/settings');
  await page.getByLabel('Store slug').waitFor();
  assert.equal(await link('Connect custom domain').count(), 0);
  await open('/dashboard/settings/domain');
  await page.getByText('Unlock Custom domain with Premium').waitFor();
  assert.equal(await btn('Connect domain').count(), 0);
  await link('View plans').click();
  await btn('Try Premium for free').click();
  await page.getByText('1 listed · Unlimited products').waitFor();
  await open('/s/flora/account/settings');
  for (const label of ['Email', 'WhatsApp']) {
    const input = page.getByLabel(label + ' offers (preview only)', { exact: true });
    await input.click();
    await page.locator('.px-offers input:checked:enabled').nth(label === 'Email' ? 0 : 1).waitFor();
  }
  await capture('marketingPreferences');
  for (const label of ['Email', 'WhatsApp']) {
    await open('/dashboard/marketing/' + label.toLowerCase());
    await btn('New ' + label + ' campaign').click();
    await fill('Campaign name', 'Weekend collection');
    if (label === 'Email') await fill('Email subject', 'New arrivals at Flora');
    await fill('Offer message', 'Explore our Indigo collection this weekend.');
    await btn('Save draft').click();
    await btn('Review campaign').click();
    await capture('marketing' + label);
    await btn('Confirm simulation').click();
    await page.getByText('1 simulated', { exact: true }).waitFor();
    await page.reload();
    await page.getByText('1 simulated', { exact: true }).waitFor();
  }
  await link('Marketing').click();
  await btn('Use Flash sale design').waitFor();
  await capture('designs');
  await btn('Use Flash sale design').click();
  assert.equal(await page.getByRole('combobox', {name:'Format'}).inputValue(), 'Countdown');
  await btn('Mobile preview').click();
  await page.getByRole('timer').waitFor();
  await capture('mobile-preview');
  await btn('Cancel').click();
  await btn('New campaign').click();
  await fill('Campaign name', 'Summer');
  await fill('Heading', 'Sunshine collection');
  const photo = { name: 'test.png', mimeType: 'image/png', buffer: await page.locator('h3').first().screenshot() };
  await page.getByLabel('Desktop image').setInputFiles(photo);
  await btn('Remove image').waitFor();
  await page.getByLabel('Mobile image').setInputFiles(photo);
  await btn('Remove image').nth(1).waitFor();
  await page.getByLabel('Publish on schedule').check();
  await capture('campaign');
  await btn('Save campaign').click();
  await btn('Pause').waitFor();
  await btn('Pause').click();
  await btn('Publish').waitFor();
  await btn('Paused').click();
  await btn('Publish').click();
  await btn('Published').click();
  await btn('Pause').waitFor();
  await capture('saved-campaign');
  await link('Coupons').click();
  await btn('Create coupon').click();
  await fill('Coupon code', 'HELLO');
  await page.getByLabel('Active', { exact: true }).check();
  await btn('Save coupon').click();
  await btn('Disable').waitFor();
  await link('Payments').click();
  await btn('Enable online payments').click();
  await btn('Disable online payments').waitFor();
  await link('AI Studio').click();
  await fill('name', 'Handmade tote');
  await btn('Generate draft').click();
  await btn('Regenerate').waitFor();
  await capture('studio');
  await open('/dashboard/settings');
  await link('Connect custom domain').click();
  await fill('Domain', 'https://flora.test/products');
  assert.ok(await btn('Connect domain').isDisabled());
  await fill('Domain', 'https://Flora.test/');
  await page.getByText(/customers will see https:\/\/flora.test\/products/).waitFor();
  await btn('Connect domain').click();
  await btn('Simulate verification').click();
  await link('Open mapped store').click();
  await page.getByText('Sunshine collection').waitFor();
  // Serve the fixture build at a synthetic HTTPS hostname without changing public DNS.
  const storefront = await (await newContext({ viewport, permissions: ['local-network-access'] })).newPage();
  storefront.setDefaultTimeout(8000);
  storefront.on('pageerror', e => errors.push(e.name));
  const mapped = 'https://flora.test';
  await storefront.route(mapped + '/**', async route => {
    const path = new URL(route.request().url());
    const response = await route.fetch({ url: web + path.pathname + path.search });
    await route.fulfill({ response });
  });
  await storefront.goto(mapped);
  await storefront.getByText('Sunshine collection').first().waitFor();
  assert.equal(storefront.url(), mapped + '/');
  // Simulations are private. Emulate a verified public response for a legacy link.
  const website = api + '/api/public/flora/website';
  await storefront.route(website, async route => {
    const response = await route.fetch();
    await route.fulfill({response, json: {...await response.json(), customDomain:'flora.test'}});
  });
  await storefront.goto(web + '/s/flora/products?category=bags&token=discard');
  await storefront.waitForURL(mapped + '/products?category=bags');
  await storefront.unroute(website);
  await storefront.goto(mapped + '/s/flora/products?category=bags');
  await storefront.waitForURL(mapped + '/products?category=bags');
  assert.equal(await storefront.locator('a[href*="/s/flora"]').count(), 0);
  await storefront.goto(mapped + '/products');
  const detail = '/products/' + item.id;
  await storefront.locator('a[href="' + detail + '"]').first().click();
  await storefront.waitForURL(mapped + detail);
  await storefront.reload();
  await storefront.getByRole('button', {name: 'Add to cart', exact: true}).first().click();
  await storefront.goto(mapped + '/cart');
  await storefront.getByRole('link', { name: 'Checkout', exact: true }).click();
  await storefront.waitForURL(mapped + '/checkout');
  await storefront.getByLabel('Full name', {exact:true}).waitFor();
  await storefront.getByRole('link', { name: 'Sign in', exact:true }).click();
  await storefront.getByRole('button', {name:'Add items and continue'}).click();
  await storefront.waitForURL(web + '/signin?returnTo=/s/flora/checkout');

  await capture('premiumShop');
  await btn('Save to wishlist').click();
  await link('Wishlist (1)').click();
  await btn('Move to cart').click();
  await link('Cart (1)').click();
  await page.getByLabel(/Save my cart/).click();
  await page.getByText('Reminders enabled').first().waitFor();
  await open('/dashboard/marketing/abandoned-carts');
  await fill('Delay in minutes', '0');
  await fill('Optional coupon', 'HELLO');
  await btn('Save rules').click();
  await page.getByText('Saved', { exact: true }).first().waitFor();
  await btn('Simulate recovery job').click();
  await page.getByText(/Try HELLO at checkout/).waitFor();
  const recovery = await link('Customer recovery link').getAttribute('href');
  const fresh = await newContext({ viewport });
  const returning = await fresh.newPage();
  returning.setDefaultTimeout(7000);
  await returning.goto(web + recovery);
  await returning.getByRole('link', { name: 'Sign in to restore your cart' }).click();
  await returning.locator('input[type=email]').fill(email);
  await returning.locator('input[type=password]').fill(password);
  await returning.getByRole('button', { name: 'Sign In', exact: true }).click();
  await returning.getByRole('button', { name: 'Restore saved items' }).click();
  await returning.getByText('Indigo tote', { exact: true }).first().waitFor();
  await fresh.close();
  await open('/s/flora/cart');
  await link('Checkout').click();
  await fill('Full name', 'Buyer');
  await fill('Phone number', '9876543210');
  await fill('Delivery address', 'Main St');
  await fill('State', 'Tamil Nadu');
  await fill('City', 'Chennai');
  await fill('Postal code (PIN)', '600001');
  await fill('Coupon code', 'HELLO');
  await btn('Apply coupon').click();
  await page.getByText('₹719.10', { exact: true }).waitFor();
  await page.getByLabel('Payment method').selectOption('online');
  await page.getByLabel('Simulation result').selectOption('failed');
  await capture('checkoutPremium');
  await btn('Place order').click();
  await page.getByText(/Simulated payment failed/).waitFor();
  await page.getByLabel('Simulation result').selectOption('successful');
  await btn('Place order').click();
  await page.getByRole('heading', { name: 'Order confirmed' }).waitFor();
  const orders = await call('/api/seller/orders', token);
  assert.equal(orders.length, 1);
  const order = orders[0];
  assert.equal(order.totalAmount, 719.1);
  await page.evaluate(
    async ({ api, id }) => {
      const res = await fetch(api + '/api/seller/orders/' + id + '/status', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + localStorage.getItem('token') },
        body: JSON.stringify({ status: 'delivered' }),
      });
      if (!res.ok) throw Error('Delivery failed');
    },
    { api, id: order.id },
  );
  await open('/s/flora' + '/account/orders/' + order.id);
  await page.getByRole('button', { name: /Review purchase/ }).click();
  await btn('5 stars').click();
  await fill('Review title', 'Excellent');
  await fill('Your review', 'Beautiful color');
  await page.getByLabel('Up to two photos').setInputFiles(photo);
  await page.getByAltText('Review', { exact: true }).waitFor();
  await capture('review');
  await btn('Submit review').click();
  await page.getByText('Submitted for review').first().waitFor();
  await open('/dashboard/reviews');
  await btn('Approve').click();
  await page.getByText(/Indigo tote · published/).waitFor();
  await open('/s/flora/products/' + item.id);
  await page.getByText('Beautiful color').waitFor();
  await storefront.goto(mapped + '/checkout');
  for (const [label, value] of [
    ['Full name', 'First purchase'], ['Email address', 'guest@example.test'],
    ['Phone number', '9876543210'], ['Delivery address', 'Park St'],
    ['City', 'Madurai'], ['State', 'Tamil Nadu'], ['Postal code (PIN)', '625001'],
  ]) await storefront.getByLabel(label, {exact:true}).fill(value);
  await storefront.getByRole('button', {name:'Place order'}).click();
  await storefront.getByRole('heading', {name:'Order confirmed'}).waitFor();
  assert.equal(storefront.url(), mapped + '/checkout');
  assert.equal((await call('/api/seller/orders', token)).length, 2);
  await storefront.context().close();
  console.log('PASS mapped domain home, product links, refresh, cart, guest order and sign-in handoff');
  await capture('storeReview');
  for (const [path, label] of [
    ['analytics', 'Export CSV'],
    ['customers', 'Buyer'],
    ['website/branding', 'Save branding'],
    ['marketing/abandoned-carts', 'Simulate recovery job'],
  ]) {
    await open('/dashboard/' + path);
    await page.getByText(label, { exact: false }).first().waitFor();
    if (path === 'website/branding') {
      await page.getByLabel('Favicon').setInputFiles(photo);
      await page.getByAltText('Favicon').waitFor();
      const saved = page.waitForResponse(r => r.url().endsWith('/branding') && r.request().method() === 'PUT');
      await btn('Save branding').click();
      assert.equal((await saved).ok(),true);
      await page.reload();
      await page.getByAltText('Favicon').waitFor();
    }
    await capture(path.replace('/', '-'));
  }
  assert.deepEqual(errors, []);
  console.log('PASS Premium end-to-end seller and customer flows', viewport.width);
};
