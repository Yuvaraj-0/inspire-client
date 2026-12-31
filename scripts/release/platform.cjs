const assert = require('node:assert/strict');
const { randomUUID, createHmac } = require('node:crypto');
function code(secret) {
  const bits = Array.from(secret, (c) =>
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'),
  ).join('');
  const bytes = Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac('sha1', bytes).update(step).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
module.exports = async ({ web, call, newContext, viewport, mongoose }) => {
  const password = randomUUID(),
    email = 'owner@platform.example.test';
  await call('/auth/register', null, { email, password });
  await mongoose.connection.collection('users').updateOne({ email }, { $set: { platformRole: 'owner' } });
  const seller = await call('/auth/register', null, { email: 'shop@example.test', password });
  await call('/api/store', seller.token, { name: 'Paper Studio', slug: 'paper-studio' });
  await call('/api/seller/support', seller.token, { message: 'Help with branding' });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.name));
  const button = (name) => page.getByRole('button', { name, exact: true });
  await page.context().addCookies([{name:'techvstore_cookies',value:'rejected',url:web}]);
  await page.goto(web + '/super-admin');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await button('Sign In').click();
  await button('Set up authenticator').click();
  const secret = await page.locator('code').textContent();
  await page.getByLabel('Authenticator or recovery code').fill(code(secret));
  await button('Verify and continue').click();
  await button('I saved the codes').click();
  await page.getByText('Active stores', { exact: true }).waitFor();
  const visit = async (name) =>
    page.getByRole('navigation', { name: 'Platform navigation' }).getByRole('link', { name, exact: true }).click();
  await visit('Seller guides');
  const video = page.getByLabel('YouTube link for Add your first product');
  const editor = page.locator('form').filter({ has: video });
  await video.waitFor();
  if (process.env.STYLE_CAPTURE) await page.screenshot({ path: process.env.STYLE_CAPTURE + '/guide-videos.png' });
  await page.setViewportSize({width:320,height:840});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.setViewportSize(viewport);
  await video.fill('https://example.test/watch?v=guideVideo1');
  await editor.getByRole('button',{name:'Save link'}).click();
  await editor.getByRole('alert').waitFor();
  await video.fill('https://youtu.be/guideVideo1?si=discard');
  await editor.getByRole('button',{name:'Save link'}).click();
  await editor.getByText('Video saved').waitFor();
  const tutorial = async () => (await call('/api/seller/guide',seller.token)).topics.find(t => t.id === 'product').video;
  assert.equal(await tutorial(),'guideVideo1');
  await video.fill('');
  await editor.getByRole('button',{name:'Remove video'}).click();
  await editor.getByText('Video removed').waitFor();
  assert.equal(await tutorial(),undefined);
  console.log('PASS owner guide videos, invalid links, seller visibility, removal');
  await visit('Sellers & stores');
  const billing = await (await newContext({ viewport })).newPage();
  billing.setDefaultTimeout(7000);
  await billing.goto(web + '/dashboard/billing');
  await billing.locator('input[type=email]').fill('shop@example.test');
  await billing.locator('input[type=password]').fill(password);
  await billing.getByRole('button', { name: 'Sign In', exact: true }).click();
  await billing.getByRole('heading', { name: 'Free plan' }).waitFor();
  for (const [plan, limit] of [['Premium', 'Unlimited'], ['Basic', 100], ['Free', 10], ['Automatic', 10]]) {
    await page.setViewportSize({ width: plan === 'Basic' ? 320 : 1280, height: 740 });
    await button('Change plan').click();
    const form = page.getByRole('dialog');
    const id = (await form.getByText(/Target ·/).textContent()).split(' · ')[1];
    await form.getByLabel('New plan').selectOption(plan.toLowerCase());
    await form.getByLabel('Reason for this action').fill('Test requested store access');
    await form.getByLabel(/Type the exact/).fill(id);
    assert.equal(await form.evaluate(el => el.scrollWidth > el.clientWidth + 1), false);
    await button('Confirm Change plan').click();
    await page.getByText(/Paper Studio now uses/).waitFor();
    await page.getByRole('cell', { name: '0 / ' + limit, exact: true }).waitFor();
    await billing.reload();
    await billing.getByRole('heading', { name: (plan === 'Automatic' ? 'Free' : plan) + ' plan' }).waitFor();
    await billing.getByText(plan === 'Premium' ? '0 listed · Unlimited products' : '0 of ' + limit + ' products', { exact: true }).waitFor();
    assert.equal(await billing.getByText(/Plan managed by the platform/).count(), plan === 'Automatic' ? 0 : 1);
  }
  console.log('PASS owner plan changes, seller billing and restoring automatic access');
  await visit('Billing plans');
  await button('Add plan').click();
  assert.equal(await page.locator('input[name=providerId]').count(), 0);
  await page.getByLabel('Plan name').fill('Studio');
  await page.getByLabel('Monthly price (₹)').fill('849');
  await page.getByLabel('Product limit').fill('725');
  await page.getByLabel('Included benefits').selectOption('premium');
  await page.getByLabel('Reason for change').fill('Studio plan release');
  await button('Create plan').click();
  await page.getByText(/Studio added · Razorpay test plan linked/).waitFor();
  await button('Edit Studio').click();
  await page.getByLabel('Product limit').fill('750');
  await page.getByLabel('Reason for change').fill('New product allowance');
  await button('Save changes').click();
  await page.getByText(/Studio updated/).waitFor();
  await button('Edit Studio').click();
  await page.getByLabel('Monthly price (₹)').fill('899');
  await page.getByLabel('Reason for change').fill('Test automatic price link');
  await button('Save changes').click();
  await page.getByText(/Studio updated · Razorpay test plan linked/).waitFor();
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 920 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    if (process.env.STYLE_CAPTURE) await page.screenshot({ path: process.env.STYLE_CAPTURE + '/prices-' + width + '.jpg', fullPage: true });
  }
  await billing.reload();
  await billing.getByRole('article', { name: 'Studio' }).locator('.bp-price').getByText('₹899', { exact: true }).waitFor();
  await visit('Sellers & stores');
  await button('Change plan').click();
  const choose = page.getByRole('dialog');
  const storeId = (await choose.getByText(/Target ·/).textContent()).split(' · ')[1];
  await choose.getByLabel('New plan').selectOption('studio');
  await choose.getByLabel('Reason for this action').fill('Apply studio benefits');
  await choose.getByLabel(/Type the exact/).fill(storeId);
  await button('Confirm Change plan').click();
  await page.getByRole('cell', { name: '0 / 750', exact: true }).waitFor();
  await billing.reload();
  await billing.getByRole('heading', { name: 'Studio plan' }).waitFor();
  await billing.getByText('0 of 750 products', { exact: true }).waitFor();
  console.log('PASS adding, editing and assigning a custom plan');
  await visit('Overview');
  for (const width of [1440, 768, 320, 1280]) {
    await page.setViewportSize({ width, height: 920 });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        path: process.env.STYLE_CAPTURE + '/owner-' + width + '.jpg',
        quality: 86,
        animations: 'disabled',
      });
    if (overflow)
      console.log(
        await page.evaluate(() =>
          [...document.querySelectorAll('.pa *')]
            .filter((el) => el.getBoundingClientRect().right > innerWidth + 1 && !el.closest('nav,.scroll'))
            .slice(0, 15)
            .map((el) => [
              el.tagName,
              el.className?.baseVal || el.className,
              Math.round(el.getBoundingClientRect().right),
            ]),
        ),
      );
    assert.equal(overflow, 0, 'Dashboard overflow at ' + width + ' by ' + overflow);
  }
  const [download] = await Promise.all([page.waitForEvent('download'), button('Export CSV').click()]);
  assert.ok(download.suggestedFilename().endsWith('.csv'));
  for (const name of [
    'User accounts',
    'Customers',
    'Sellers & stores',
    'Products',
    'Orders',
    'Subscriptions',
    'Payments',
    'Reviews',
    'Announcements',
    'Staff access',
    'Audit log',
    'Operations',
    'Support inbox',
  ]) {
    await visit(name);
    await page.getByText(/^[0-9,]+ records?$/).waitFor();
  }
  await button('View').first().click();
  const dialog = page.getByRole('dialog');
  const target = (await dialog.getByText(/Target ·/).textContent()).split(' · ')[1];
  await button('Reply').click();
  await dialog.getByLabel('Message').fill('Open the website settings.');
  await dialog.getByLabel('Reason for this action').fill('Branding request');
  await dialog.getByLabel(/Type the exact/).fill(target);
  await button('Confirm Reply').click();
  await page.getByText(/Change recorded/).waitFor();
  assert.equal(
    (await call('/api/seller/support/tickets', seller.token))[0].replies[0],
    'Open the website settings.',
  );
  await page.reload();
  await page.getByLabel('Authenticator or recovery code').waitFor();
  assert.equal(await page.getByRole('table').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'PASS platform sign-in, MFA, charts, CSV, all record pages, ticket reply, refresh lock and four widths',
  );
};
