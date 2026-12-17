const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function verifyPhotoRetry({ api, web, call, newContext }) {
  const email = 'photos@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { name: 'Photo Shop', slug: 'photo-shop' });
  const context = await newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto(web + '/dashboard/products');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.getByRole('button', { name: 'Add product' }).click();
  const name = page.getByLabel('Product name');
  await name.fill('Cotton shirt');
  await require('./add-category.cjs')(page, 'shirts');
  await page.getByLabel('Base price').fill('120');
  await page.getByRole('button', { name: 'Add color' }).click();
  await page.getByLabel('Color name').fill('Blue');
  await page.getByLabel('Size', { exact: true }).fill('M');
  await page.getByLabel('Stock', { exact: true }).fill('4');
  await page.getByLabel('Price (₹)', { exact: true }).fill('135');
  await page.getByLabel('Variant photos').setInputFiles({
    name: 'blue.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWPQDmnUDmlkgFAAGrYEASSJDc8AAAAASUVORK5CYII=', 'base64'),
  });

  let subscriptions = 0, creates = 0;
  const products = api + '/api/seller/products';
  page.on('request', req => {
    if (req.url() === api + '/api/billing/subscribe') subscriptions++;
    if (req.method() === 'POST' && req.url() === products) creates++;
  });
  const save = page.getByRole('button', { name: 'Save product', exact: true });
  // Hold only the reply so we can observe the real pending button and server error.
  let releaseReply;
  const pending = new Promise(resolve => { releaseReply = resolve; });
  await page.route(products, async route => {
    const response = await route.fetch();
    await pending;
    await route.fulfill({ response });
  }, { times: 1 });
  try {
    await save.click();
    assert.ok(await page.getByRole('button', { name: 'Saving…' }).isDisabled());
  } finally { releaseReply(); }
  await page.getByRole('alert').filter({ hasText: 'Photo uploads are unavailable' }).waitFor();
  assert.equal(await name.inputValue(), 'Cotton shirt');
  await page.getByText('New: blue.png').waitFor();
  assert.deepEqual(await call('/api/seller/products', token), []);

  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await save.click();
  const heading = page.getByRole('heading', { name: 'Cotton shirt' });
  await heading.waitFor();
  await page.reload();
  await heading.waitFor();
  const saved = await call('/api/seller/products', token);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].variants[0].sizes[0].price, 135);
  assert.deepEqual(saved[0].variants[0].images, []);
  assert.equal(creates, 2);
  assert.equal(subscriptions, 0);
  console.log('PASS photo upload failure, retained draft, photo-free retry and refresh; no billing request');
};
