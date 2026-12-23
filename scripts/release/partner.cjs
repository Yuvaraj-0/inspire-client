const assert = require('node:assert/strict');
const { randomUUID, createHmac } = require('node:crypto');

module.exports = async function partnerCheckout({ api, web, call, newContext, viewport }) {
  const email = 'partner@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { slug: 'silk', name: 'Silk Studio' });
  await call('/api/billing/development-plan', token, { plan: 'premium' });
  const item = await call('/api/seller/products', token, { name: 'Scarf', category: 'wraps', basePrice: 799 });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(9000);
  const btn = name => page.getByRole('button', { name, exact: true });
  const payments = web + '/dashboard/payments';
  await page.route('https://auth.razorpay.com/authorize**', async route => {
    const query = new URL(route.request().url()).searchParams;
    const callback = query.get('redirect_uri');
    assert.equal(callback, api + '/api/merchant/razorpay/callback');
    await route.fulfill({ status: 200, contentType: 'text/html',
      body: '<a href="' + callback + '?code=approved&state=' + query.get('state') + '">Approve test seller</a>' });
  });
  await page.goto(payments);
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await btn('Sign In').click();
  await btn('Connect Razorpay').click();
  await page.getByText('Approve test seller').click();
  await page.getByText('acc_Fixture', { exact: true }).waitFor();
  assert.equal(page.url(), payments);
  assert.ok(await page.evaluate(() => !sessionStorage.getItem('techvstore:razorpay:state')));
  await btn('Enable online payments').click();
  await btn('Disable online payments').waitFor();
  await page.reload();
  await btn('Disable online payments').waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.STYLE_CAPTURE) await page.screenshot({path: process.env.STYLE_CAPTURE + '/partner' + viewport.width + '.png'});

  const buyer = await (await newContext({ viewport })).newPage();
  buyer.setDefaultTimeout(9000);
  const signature = createHmac('sha256', 'partner-fixture-only').update('order_Fixture|pay_Fixture').digest('hex');
  await buyer.addInitScript(signature => {
    window.Razorpay = class {
      constructor(opts) { this.opts = opts; }
      on() {}
      open() {
        if (this.opts.key !== 'rzp_test_oauth_fixture' || this.opts.amount !== 79900 ||
            this.opts.order_id !== 'order_Fixture') throw Error('Incorrect merchant checkout');
        this.opts.handler({ razorpay_payment_id: 'pay_Fixture', razorpay_signature: signature });
      }
    };
  }, signature);
  const root = web + '/s/silk';
  await buyer.goto(root + '/products/' + item.id);
  await buyer.getByRole('button', { name: 'Add to cart', exact: true }).first().click();
  await buyer.goto(root + '/cart');
  await buyer.getByRole('link', { name: 'Checkout', exact: true }).click();
  for (const [name, value] of Object.entries({ 'Full name': 'Buyer', 'Phone number': '9876543210',
    'Delivery address': 'Main St', 'State': 'Tamil Nadu', 'City': 'Chennai', 'Postal code (PIN)': '600001' })) {
    await buyer.getByLabel(name, { exact: true }).fill(value);
  }
  await buyer.locator('input[type=email]').first().fill('buyer@example.test');
  await buyer.getByLabel('Payment method').selectOption('online');
  await buyer.getByText('Razorpay test checkout', { exact: true }).filter({ visible: true }).first().waitFor();
  await buyer.getByRole('button', { name: 'Place order' }).click();
  await buyer.getByText('Order confirmed', { exact: true }).waitFor();
  await page.reload();
  await page.getByText(/successful/).first().waitFor();
  await btn('Disconnect Razorpay').click();
  await btn('Confirm disconnect').click();
  await btn('Connect Razorpay').waitFor();
  console.log('Partner test consent, opt-in, buyer checkout, transaction and revocation passed', viewport.width);
};
