const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function verify({ api, web, call, newContext, viewport }) {
  const email = 'plans@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { name: 'Plan Preview', slug: 'plan-preview', whatsapp: '9876543210' });
  await call('/api/seller/products', token, {name:'Studio Bag',category:'bags',basePrice:90});
  const context = await newContext({viewport});
  const errors = [];
  context.on('page', tab => tab.on('pageerror', error => errors.push(error.name)));
  context.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push('console error');
  });
  context.on('response', response => {
    if (response.status() >= 400 && new URL(response.url()).origin === api) errors.push('API ' + response.status());
  });
  context.on('requestfailed', req => {
    if (new URL(req.url()).origin === api && !req.failure()?.errorText.includes('ABORTED')) errors.push('API request failed');
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  let checkoutRequests = 0;
  context.on('request', req => {
    const url = new URL(req.url());
    if (url.pathname === '/api/billing/subscribe' || url.hostname.endsWith('razorpay.com')) checkoutRequests++;
  });
  await page.goto(web + '/dashboard/billing');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.getByText(/Development mode/).waitFor();
  const shop = await context.newPage();
  const editor = await context.newPage();
  for (const tab of [shop,editor]) tab.setDefaultTimeout(8000);
  await shop.goto(web+'/s/plan-preview');
  await shop.getByRole('link',{name:/Studio Bag/}).click();
  await shop.getByRole('button',{name:'Add to cart'}).click();
  const whatsapp=shop.getByRole('button',{name:'Order on WhatsApp'});
  await shop.getByText('Your cart',{exact:true}).waitFor();
  await editor.goto(web+'/dashboard/website');
  await editor.getByRole('button',{name:'Orbit',exact:true}).waitFor();
  await editor.getByLabel('Headline').fill('Unpublished heading');
  await page.getByRole('button', { name: 'Try Basic for free' }).click();
  await page.getByText('1 of 100 products').waitFor();
  await whatsapp.waitFor();
  await page.getByRole('button',{name:'Try Premium for free'}).click();
  await page.getByText('1 listed · Unlimited products').waitFor();
  await editor.getByText(/premium plan/i).waitFor();
  await editor.getByRole('button',{name:'Prism',exact:true}).waitFor();
  assert.equal(await editor.getByLabel('Headline').inputValue(),'Unpublished heading');
  await call('/api/seller/website/publish',token,{revision:0,draft:{template:'eclipse'}});
  await page.reload();
  await page.getByText('1 listed · Unlimited products').waitFor();
  await page.getByRole('button', { name: 'Switch to Free' }).click();
  await page.getByText('1 of 10 products').waitFor();
  await whatsapp.waitFor();
  await editor.getByText(/free plan/i).first().waitFor();
  assert.equal(await editor.getByLabel('Headline').inputValue(),'Unpublished heading');
  await page.getByRole('button',{name:'Try Premium for free'}).click();
  await shop.locator('[data-layout=immersive]').waitFor();
  await whatsapp.waitFor();
  await shop.getByText('Subtotal ₹90.00').waitFor();
  assert.equal(checkoutRequests, 0);
  assert.deepEqual(errors, []);
  console.log('PASS development plan switching and refresh without checkout');
};
