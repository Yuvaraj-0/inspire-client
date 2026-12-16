const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
module.exports = async function storefront({ web, call, newContext, viewport }) {
  const password = randomUUID();
  const email = 'owner@example.test';
  const {token} = await call('/auth/register', null, {email, password});
  const settings = await call('/api/store', token, {slug:'copper',name:'Copper Studio'});
  assert.equal(settings.publicUrl, web + '/s/copper');
  const product = await call('/api/seller/products', token, {name:'Tote',category:'bags',basePrice:499});
  const page = await (await newContext({viewport})).newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.name));
  page.on('response', r => {
    if (r.status() >= 400) errors.push(new URL(r.url()).pathname + ' ' + r.status());
  });
  await page.goto(web);
  await page.getByLabel('Store code').fill('Copper');
  await page.getByRole('button',{name:'Open store'}).click();
  await page.waitForURL(settings.publicUrl);
  await page.getByText('Copper Studio',{exact:false}).first().waitFor();
  await page.goto(settings.publicUrl + '/products/' + product.id);
  await page.reload();
  await page.getByRole('button',{name:'Add to cart',exact:true}).first().click();
  await page.goto(settings.publicUrl + '/checkout');
  await page.getByRole('link', {name:'Sign in',exact:true}).click();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button',{name:'Sign In',exact:true}).click();
  await page.waitForURL(settings.publicUrl + '/checkout');
  await page.getByLabel('Full name',{exact:true}).waitFor();
  for (const privatePage of ['/super-admin/plans','/dashboard/settings/domain']) {
    await page.goto(web + privatePage);
    await page.getByRole('heading',{name:'404'}).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log('PASS public store link, product refresh, customer checkout sign-in, no dashboards', viewport.width);
};
