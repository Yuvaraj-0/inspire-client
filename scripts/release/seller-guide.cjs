const assert = require('node:assert/strict');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const addCategory = require('./add-category.cjs');

// GUIDE_CAPTURE=1 regenerates the cropped help images from this fictional shop.
module.exports = async function sellerGuide({ web, call, newContext, viewport, mongoose }) {
  const email = 'demo@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  const ctx = await newContext({ viewport, reducedMotion: 'reduce' });
  await ctx.addCookies([{ name: 'techvstore_cookies', value: 'rejected', url: web }]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(7500);
  const button = name => page.getByRole('button', { name, exact: true });
  const goto = trail => page.goto(web + '/dashboard' + trail);
  const fit = async name => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflows');
    if (process.env.STYLE_CAPTURE) await page.screenshot({ path: process.env.STYLE_CAPTURE+'/'+name+'.png', fullPage: name === 'phone' });
  };
  const capture = async (name, locator) => {
    await locator.waitFor();
    if (process.env.GUIDE_CAPTURE !== '1') return;
    await page.evaluate(() => document.fonts.ready);
    await locator.screenshot({ animations:'disabled', type:'jpeg', quality:91,
      path: path.join(__dirname,'../../public/seller-guide',name+'.jpg') });
    console.log('Captured',name);
  };
  await mongoose.connection.collection('guidevideos').insertOne({ _id: 'product', video: 'guideVideo1' });
  await goto('');
  if (process.env.GUIDE_CAPTURE !== '1') {
    for (const name of ['create','website','website-basic','website-premium','product','share','checkout','domain','payments','processing','shipping','delivery']) {
      await page.evaluate(src => { const img = new Image(); img.src = src; return img.decode(); }, '/seller-guide/' + name + '.jpg');
    }
  }
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await button('Sign In').click();
  await page.getByText('How to set up your store').click();
  await button('View screenshot').waitFor();
  await page.getByLabel('Store name').fill('Willow Studio');
  await page.getByLabel('Store slug').fill('willow-studio');
  await page.getByText('Store URL is available').waitFor();
  await capture('create',page.locator('form').filter({has:button('Create store')}));
  await button('Create store').click();
  await page.getByText('1 of 5 complete').waitFor();
  await page.getByText('1 template · Up to 10 products').waitFor();
  await page.getByRole('navigation',{ name:'Seller navigation' }).getByRole('link',{ name:'Orders' }).waitFor();
  const video = page.getByRole('link',{name:'Watch on YouTube'});
  assert.equal(await video.getAttribute('href'),'https://www.youtube.com/watch?v=guideVideo1');
  await fit('first-login');
  for (const width of [375, 768, 961, 1024, 1180]) {
    await page.setViewportSize({width, height:840});
    await fit('guide-' + width);
  }
  await page.setViewportSize({ width:320, height:840 });
  await fit('phone');
  await button('Help chat').click();
  await button('How do I add products and stock?').click();
  await page.getByRole('log').getByText(/In Products/).waitFor();
  assert.equal(await button('Where do I add a tracking number?').count(),0);
  await page.getByLabel('Seller question').fill('what about my courier?');
  await button('Send question').click();
  await page.getByText(/first purchase will unlock/).waitFor();
  await fit('chat');
  await page.getByLabel('Ask AI about my question').check();
  await page.getByLabel('Seller question').fill('How do I choose my product category?');
  await button('Send question').click();
  await page.getByText('AI answer',{exact:true}).waitFor();
  await page.getByText('Use Manage to add a category.').waitFor();
  await page.getByLabel('Seller question').fill('Website offline');
  await button('Send question').click();
  await page.getByText(/AI is temporarily unavailable/).waitFor();
  await page.getByRole('log').getByText(/Save draft keeps/).waitFor();
  await fit('chat-fallback');
  await page.keyboard.press('Escape');
  await page.setViewportSize(viewport);
  await page.locator('.sd-title h2').click();
  await capture('share',page.locator('.sd-share'));
  await page.getByRole('link',{ name:'Open product editor' }).click();
  await page.getByLabel('Product name').fill('Canvas tote');
  await addCategory(page,'Bags');
  await page.locator('input[name=basePrice]').fill('499');
  await page.locator('textarea[name=description]').fill('A lightweight cotton bag for everyday use.');
  await capture('product',page.locator('.sd-editor'));
  await button('Save product').click();
  await page.getByText('Product added',{exact:true}).first().waitFor();
  await goto('');
  await page.getByText('2 of 5 complete').waitFor();
  assert.equal(await video.count(),0);
  if (process.env.GUIDE_CAPTURE !== '1') {
    await button('View screenshot').click();
    await page.getByRole('dialog').locator('img').evaluate(img => img.decode());
    await page.keyboard.press('Escape');
  }
  await goto('/website');
  const gallery = async file => {
    if (process.env.GUIDE_CAPTURE !== '1') return;
    await button('Publish').waitFor();
    const toolbar = page.locator('[data-editor-toolbar]');
    await toolbar.scrollIntoViewIfNeeded();
    const box = await toolbar.boundingBox();
    await page.screenshot({
      clip:{ x:box.x, y:box.y, width:box.width, height:Math.min(555,viewport.height-box.y) },
      type:'jpeg',quality:91,animations:'disabled',path:path.join(__dirname,'../../public/seller-guide/' + file + '.jpg') });
  };
  await gallery('website');
  await button('Publish').click();
  await page.getByText('Published to your storefront').waitFor();
  await goto('/settings');
  await page.getByText('Store URL is available').waitFor();
  await page.locator('input[type=tel]').fill('+1 202 555 0149');
  await capture('checkout',page.locator('form').filter({has:button('Save changes')}));
  await goto('');
  await page.getByText('3 of 5 complete').waitFor();
  await button('I reviewed checkout').click();
  await button('I shared my link').click();
  await page.getByText('5 of 5 complete').waitFor();
  await page.locator('.sg-summary').click();
  await button('Undo completion').click();
  await page.getByText('4 of 5 complete').waitFor();
  await button('I shared my link').click();
  await page.getByText('5 of 5 complete').waitFor();
  await page.reload();
  await page.getByText('5 of 5 complete').waitFor();
  await mongoose.connection.collection('stores').updateOne({slug:'willow-studio'},{$set:{manualPlan:'basic'}});
  await page.reload();
  await page.getByText('6 templates · Up to 100 products').waitFor();
  await page.getByText('4 of 5 complete').waitFor();
  await page.locator('.sg-row').filter({hasText:'Customize and publish'}).click();
  assert.equal(await page.locator('.sg-thumb img').getAttribute('src'),'/seller-guide/website-basic.jpg');
  assert.equal(await page.locator('.sg-optional').count(),0);
  if (process.env.GUIDE_CAPTURE === '1') {
    await goto('/website');
    await gallery('website-basic');
    await goto('');
    await page.getByText('4 of 5 complete').waitFor();
  }
  await mongoose.connection.collection('stores').updateOne({slug:'willow-studio'},{$set:{manualPlan:'premium'}});
  await page.reload();
  await page.getByText('17 templates · Unlimited products').waitFor();
  await page.getByText('Optional tools').waitFor();
  await fit('premium');
  if (process.env.GUIDE_CAPTURE === '1') {
    await goto('/website');
    await gallery('website-premium');
    await goto('');
    await page.getByText('4 of 5 complete').waitFor();
  }
  await page.locator('.sg-row').filter({hasText:'Connect Razorpay'}).click();
  await page.getByText(/Only test connections/).waitFor();
  await page.getByRole('link',{name:'Review payments'}).click();
  await button('Set up payments').waitFor();
  // PARTNER_ONLY=1 GUIDE_CAPTURE=1 captures connection, approval and buyer checkout.
  await page.getByRole('heading',{ name:'Accept online payments' }).waitFor();
  await goto('/settings/domain');
  await page.locator('input[name=host]').fill('shop.example.com');
  await capture('domain',page.locator('form.px-box').filter({has:page.locator('input[name=host]')}));
  await goto('/orders');
  await page.getByText(/No orders yet/).waitFor();
  assert.equal(await page.locator('.sg-tip').count(),0);
  const [p] = await call('/api/seller/products', token);
  await call('/api/public/willow-studio/orders', null, { requestId:randomUUID(),
    delivery:{email:'buyer@example.test',city:'Chennai',state:'Tamil Nadu',pincode:'600001',name:'Demo Buyer',
      address:'10 Sample Street',phone:'9876543210'},items:[{productId:p.id,quantity:1}] });
  await page.reload();
  await button('View details').click();
  await page.getByText('Confirm and pack',{exact:true}).waitFor();
  const status = page.getByLabel('New status');
  await status.selectOption('processing');
  await capture('processing',status.locator('../..'));
  await button('Update status').click();
  await page.getByText('Add courier tracking',{exact:true}).waitFor();
  if (process.env.STYLE_CAPTURE) await page.locator('.sd-detail .sg-tip').screenshot({
    path:process.env.STYLE_CAPTURE+'/tracking-walkthrough.png',animations:'disabled' });
  await page.getByLabel('Courier company').fill('DTDC');
  await page.getByLabel('Tracking number').fill('DEMO123456');
  await page.getByText('Order status updated',{exact:true}).first().waitFor({state:'hidden'});
  await capture('shipping',page.locator('.sd-detail details').filter({has:button('Mark shipped')}));
  await button('Mark shipped').click();
  await page.getByText('Update delivery status',{exact:true}).waitFor();
  await status.selectOption('out_for_delivery');
  await capture('delivery',status.locator('../..'));
  await button('Update status').click();
  await page.locator('.sd-detail select option:checked').filter({hasText:'out for delivery'}).waitFor({state:'attached'});
  await button('Mark delivered').click();
  await button('Mark delivered').waitFor({state:'hidden'});
  assert.equal((await call('/api/seller/orders',token))[0].status,'delivered');
  await button('Help chat').click();
  await button('Where do I add a tracking number?').click();
  await page.getByRole('log').getByText(/exactly as printed/).waitFor();
  console.log('PASS seller checklist, mobile help, plan changes, payment mode, first order and courier walkthrough');
};
