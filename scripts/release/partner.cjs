const assert = require('node:assert/strict');
const { randomUUID, createHmac } = require('node:crypto');

module.exports = async function partnerCheckout({ api, web, partnerWebhook, call, newContext, viewport }) {
  const email = 'partner@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { slug: 'silk', name: 'Silk Studio' });
  await call('/api/billing/development-plan', token, { plan: 'basic' });
  const item = await call('/api/seller/products', token, { name: 'Scarf', category: 'wraps', basePrice: 799 });
  const page = await (await newContext({ viewport })).newPage();
  await page.context().addCookies([{name:'techvstore_cookies',value:'rejected',url:web}]);
  page.setDefaultTimeout(9000);
  const btn = name => page.getByRole('button', { name, exact: true });
  const payments = web + '/dashboard/payments';
  const shot = async (name, section) => {
    if (viewport.width !== 1280 || (process.env.GUIDE_CAPTURE !== '1' && !process.env.STYLE_CAPTURE)) return;
    await section.screenshot({ animations:'disabled', type:'jpeg', quality:92,
      path: require('node:path').join(process.env.STYLE_CAPTURE || __dirname + '/../../public/seller-guide', name + '.jpg') });
  };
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
  await page.getByText('Unlock Payments with Premium').waitFor();
  assert.equal(await btn('Set up payments').count(), 0);
  if (process.env.GUIDE_CAPTURE !== '1') {
    await btn('View setup screenshots').click();
    const example = page.getByRole('dialog');
    for (const label of ['Connect','Enable','Buyer checkout']) {
      await example.getByRole('button',{name:label,exact:true}).click();
      await example.getByAltText(label + ' in a Razorpay test store').evaluate(img => img.decode());
      assert.ok(await example.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    await page.keyboard.press('Escape');
  }
  await call('/api/billing/development-plan', token, { plan: 'premium' });
  await page.reload();
  const simulation = !(await call('/api/seller/premium/payments', token)).partner;
  await btn('View setup screenshots').waitFor();
  if (simulation) {
    await page.getByText('Platform setup pending').waitFor();
    assert.equal(await page.locator('.rz-verification').count(), 0);
    assert.ok(await btn('Set up payments').isDisabled());
    await page.getByRole('link',{name:/Try a local simulation/}).click();
    await btn('Enable simulation').click();
    await btn('Disable simulation').waitFor();
    assert.equal(await page.locator('.rz-step[data-done=true]').count(), 0);
  } else {
    await btn('Set up payments').waitFor();
    assert.equal(await page.locator('.rz-step').count(), 4);
    assert.equal(await page.locator('.rz-step[data-done=true]').count(), 0);
    assert.equal(await btn('Enable online payments').count(), 0);
    await shot('payments',page.locator('.rz-steps'));
    if (process.env.STYLE_CAPTURE) await page.locator('.rz-setup').screenshot({
      path:process.env.STYLE_CAPTURE+'/setup-'+viewport.width+'.jpg',quality:92,animations:'disabled',
    });
    const optIn = page.getByRole('checkbox', { name: /Automatically enable test checkout for Silk Studio/ });
    assert.ok(!await optIn.isChecked());
    await optIn.check();
    await btn('Set up payments').click();
    await page.getByText('Approve test seller').click();
    await page.getByText('acc_Fixture', { exact: true }).waitFor();
    const checks = page.locator('.rz-verification');
    const kyc = checks.getByRole('region', { name:'KYC verification' });
    const bank = checks.getByRole('region', { name:'Bank verification' });
    assert.equal(await checks.getByText('Check on Razorpay').count(), 2);
    assert.equal(await checks.locator('input, textarea').count(), 0);
    for (const name of ['Complete Razorpay setup', 'Manage bank details']) {
      const link = checks.getByRole('link', { name, exact: true });
      assert.equal(await link.getAttribute('href'), 'https://dashboard.razorpay.com/');
      assert.equal(await link.getAttribute('target'), '_blank');
      assert.match(await link.getAttribute('rel'), /noopener/);
    }
    await bank.getByText('Account & Settings → Bank account details').waitFor();
    await page.context().route('https://dashboard.razorpay.com/', route => route.fulfill({
      contentType: 'text/html', body: '<p>Merchant dashboard fixture</p>',
    }));
    const popup = page.waitForEvent('popup');
    await checks.getByRole('link', { name: 'Complete Razorpay setup' }).click();
    const dashboard = await popup;
    await dashboard.getByText('Merchant dashboard fixture').waitFor();
    assert.equal(await dashboard.evaluate(() => window.opener === null), true);
    assert.equal(page.url(), payments);
    assert.equal(await page.locator('.rz-step[data-done=true]').count(), 1);
    assert.equal(await btn('Enable simulation').count(), 0);
    await btn('Pause automatic activation').waitFor();
    const started = Math.floor(Date.now()/1000);
    async function update(state, offset, label, bankState) {
      const body = JSON.stringify({ event: 'account.' + state, created_at: started + offset, account_id: 'acc_Fixture',
        payload: { account: { entity: { id: 'Fixture', entity: 'merchant', activated: state === 'activated',
          merchant_detail: { activation_status: state, bank_details_verification_status: bankState } } } } });
      const signature = createHmac('sha256', partnerWebhook).update(body).digest('hex');
      const result = await fetch(api + '/api/merchant/razorpay/webhook', { method:'POST', body,
        headers: { 'content-type': 'application/json', 'x-razorpay-signature': signature } });
      assert.equal(result.status, 200);
      if (offset === 0) {
        await dashboard.close();
        await page.bringToFront();
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      } else await btn('Refresh status').click();
      await page.locator('.rz-aside').getByText(label, { exact: true }).waitFor();
    }
    await update('under_review', 0, 'Under review', 'initiated');
    await kyc.getByText('Under review', { exact:true }).waitFor();
    await bank.getByText('In progress', { exact:true }).waitFor();
    await update('needs_clarification', 1, 'Needs info', 'failed');
    await bank.getByText('Failed', { exact:true }).waitFor();
    await page.getByRole('link', { name:'Provide details on Razorpay' }).waitFor();
    const bankPopup = page.waitForEvent('popup');
    await bank.getByRole('link', { name: 'Manage bank details' }).click();
    const bankDashboard = await bankPopup;
    await bankDashboard.getByText('Merchant dashboard fixture').waitFor();
    await bankDashboard.close();
    await page.bringToFront();
    assert.equal(page.url(), payments);
    assert.equal((await call('/api/public/silk/website')).features.online, null);
    await update('activated', 2, 'Active', 'initiated');
    await kyc.getByText('Approved', { exact:true }).waitFor();
    await bank.getByText('In progress', { exact:true }).waitFor();
    await update('activated', 3, 'Active', 'verified');
    await bank.getByText('Verified', { exact:true }).waitFor();
    if (process.env.STYLE_CAPTURE) await page.locator('.rz-setup').screenshot({
      path:process.env.STYLE_CAPTURE+'/verified-'+viewport.width+'.jpg',quality:92,animations:'disabled',
    });
    await btn('Pause online payments').waitFor();
    await shot('payments-enable',page.locator('.rz-steps'));
    assert.equal(page.url(), payments);
    assert.ok(await page.evaluate(() => !sessionStorage.getItem('techvstore:razorpay:state')));
    await btn('Pause online payments').click();
    await btn('Resume online payments').click();
    await btn('Pause online payments').waitFor();
    await page.reload();
    await btn('Pause online payments').waitFor();
    await bank.getByText('Verified', { exact:true }).waitFor();
    await btn('Help chat').click();
    await page.getByLabel('Seller question').fill('Where do I change my settlement bank?');
    await btn('Send question').click();
    await btn('Show me where').click();
    await page.locator('[aria-label="Bank verification"][data-walk-current]').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.rz-step[data-done=true]').count(), 3);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.STYLE_CAPTURE) await page.screenshot({path: process.env.STYLE_CAPTURE + '/partner' + viewport.width + '.png'});

  const buyer = await (await newContext({ viewport })).newPage();
  await buyer.context().addCookies([{name:'techvstore_cookies',value:'rejected',url:web}]);
  buyer.setDefaultTimeout(9000);
  const signature = createHmac('sha256', 'partner-fixture-only').update('order_Fixture|pay_Fixture').digest('hex');
  if (!simulation) await buyer.addInitScript(signature => {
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
  if (simulation) await buyer.getByLabel('Simulation result').selectOption('successful');
  else await buyer.getByText('Razorpay test checkout', { exact: true }).filter({ visible: true }).first().waitFor();
  if (!simulation) await shot('payments-buyer',buyer.locator('.co-summary'));
  await buyer.getByRole('button', { name: 'Place order' }).click();
  await buyer.getByText('Order confirmed', { exact: true }).waitFor();
  await btn('Refresh status').click();
  await page.getByText(/successful/).first().waitFor();
  if (simulation) {
    assert.equal(await page.locator('.rz-step[data-done=true]').count(), 0);
    assert.equal((await call('/api/seller/orders',token))[0].paymentMethod,'simulation');
    await btn('Disable simulation').click();
    await btn('Enable simulation').waitFor();
    console.log('Pending partner setup and separate simulated buyer order passed', viewport.width);
    return;
  }
  await page.getByText('Test payment verified').waitFor();
  assert.equal(await page.locator('.rz-step[data-done=true]').count(), 4);
  const order = (await call('/api/seller/orders',token))[0];
  assert.equal(await page.getByRole('link',{name:/View order #/}).getAttribute('href'),'/dashboard/orders?order='+order.id);
  await btn('Pause online payments').click();
  await btn('Resume online payments').waitFor();
  assert.equal(await page.locator('.rz-step[data-done=true]').count(), 2);
  await btn('Disconnect Razorpay').click();
  await btn('Confirm disconnect').click();
  await btn('Set up payments').waitFor();
  assert.equal(await page.locator('.rz-verification').count(), 0);
  assert.equal(await page.locator('.rz-step[data-done=true]').count(), 0);
  console.log('Partner test consent, opt-in, buyer checkout, transaction and revocation passed', viewport.width);
};
