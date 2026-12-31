const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function sellerWalkthrough({web, call, newContext, viewport}) {
  const email = 'tour@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, {email, password});
  await call('/api/store', token, {slug:'willow-studio', name:'Willow Studio'});
  const page = await (await newContext({viewport})).newPage();
  await page.context().addCookies([{name:'techvstore_cookies',value:'rejected',url:web}]);
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const btn = (name, scope=page) => scope.getByRole('button', {name,exact:true});
  const shot = async name => {
    if (process.env.STYLE_CAPTURE) await page.screenshot({path:process.env.STYLE_CAPTURE+'/walk-'+name+'-'+viewport.width+'.png'});
  };
  const go = async path => {
    await page.goto(web+'/dashboard/'+path);
    await btn('Help chat').waitFor();
  };
  const jump = async (label, scope=page) => {
    await scope.getByLabel('Jump to a step').selectOption({label});
    await scope.locator('[data-walk-current]').first().waitFor();
  };
  const fits = async name => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name+' has horizontal overflow');
  };
  try {
    await page.goto(web+'/dashboard');
    await page.locator('input[type=email]').fill(email);
    await page.locator('input[type=password]').fill(password);
    await btn('Sign In').click();
    await btn('Guide me').waitFor();
    await page.getByText('Need help? Ask me').waitFor();
    await shot('home');
    await btn('Help chat').click();
    await page.getByLabel('Seller question').fill('Why manage categories?');
    await btn('Send question').click();
    await page.getByRole('log').getByText(/Rename updates linked products/).waitFor();
    await page.keyboard.press('Escape');
    await go('payments');
    await btn('Guide me').click();
    await page.locator('.px-locked[data-walk-current]').waitFor();
    assert.equal(await btn('Set up payments').count(),0);
    await go('orders');
    await page.getByText('No orders yet.',{exact:false}).first().waitFor();
    assert.equal(await btn('Guide me').count(),0);
    await go('products');
    await btn('Guide me').click();
    await btn('Next').click();
    await btn('Add product').click();
    await page.locator('[name="name"][data-walk-current]').waitFor();
    await page.getByLabel('Product name').fill('Indigo shirt');
    await jump('Add a color or variant');
    await btn('Add color').click();
    await btn('Next').click();
    await page.getByLabel('Color name').fill('Navy');
    await btn('Help chat').click();
    await page.getByLabel('Seller question').fill('How do I add size and stock?');
    await btn('Send question').click();
    await page.getByRole('log').getByText(/8 units/).waitFor();
    await shot('chat');
    await btn('Show me where').click();
    await page.getByLabel("Seller question").waitFor({state:"detached"});
    await page.locator('[data-help="size"][data-walk-current]').waitFor();
    await page.getByLabel('Size', {exact:true}).fill('M');
    await page.getByLabel('Stock', {exact:true}).fill('8');
    await page.getByLabel('Price (₹)',{exact:true}).fill('499');
    await btn('Add size').click();
    await page.getByLabel('Size', {exact:true}).last().fill('L');
    await page.getByLabel('Stock', {exact:true}).last().fill('4');
    await page.getByLabel('Price (₹)',{exact:true}).last().fill('549');
    await fits('product');
    await shot('variant');
    await page.keyboard.press('Escape');
    await btn('Guide me').waitFor();
    assert.equal(await page.getByLabel('Product name').inputValue(),'Indigo shirt');
    await call('/api/billing/development-plan',token,{plan:'premium'});
    await go('website');
    await btn('Guide me').click();
    await page.locator('.tg-market[data-walk-current]').waitFor();
    await btn('Customize').first().click();
    await page.locator('[data-editor="style"][data-walk-current]').waitFor();
    await jump('Write a homepage banner');
    await page.getByLabel('Headline',{exact:true}).fill('Our cotton collection');
    await fits('website');
    await shot('banner');
    await jump('Add products in the template');
    await btn('Add product').click();
    const editor = page.getByRole('dialog',{name:'New catalogue product'});
    await editor.locator('[name="name"][data-walk-current]').waitFor();
    await editor.getByLabel('Product name').fill('Everyday tote');
    await btn('Next', editor).click();
    await btn('Manage categories',editor).click();
    const categories = page.getByRole('dialog',{name:'Manage categories'});
    await categories.getByLabel('New category').fill('Bags');
    await btn('Add category', categories).click();
    await categories.waitFor({state:'hidden'});
    assert.equal(await editor.locator('[name=category]').inputValue(),'bags');
    await editor.locator('[name=basePrice]').fill('349');
    await btn('Help chat',editor).click();
    await page.getByLabel('Seller question').fill('What is the base price?');
    await btn('Send question').click();
    await btn('Show me where').click();
    await page.getByLabel("Seller question").waitFor({state:"detached"});
    await editor.locator('[name=basePrice][data-walk-current]').waitFor();
    await page.keyboard.press('Escape');
    await btn('Guide me',editor).waitFor();
    assert.equal(await editor.locator('[name=basePrice]').inputValue(),'349');
    await shot('catalog');
    await btn('Save product',editor).click();
    await editor.waitFor({state:'hidden'});
    assert.equal(await page.getByLabel('Headline',{exact:true}).inputValue(),'Our cotton collection');
    await jump('Feature your products');
    await page.getByLabel('Spotlight product').selectOption({label:'Everyday tote'});
    await jump('Introduce your business');
    await page.getByLabel('About your store').fill('We make small batches in Chennai.');
    await jump('Publish contact details');
    await page.getByLabel('Public email').fill('hello@example.test');
    await jump('Explain how to reach you');
    assert.equal(await page.locator('[data-editor=pageCopy] select').inputValue(), 'contact');
    await jump('Explain returns');
    await page.locator('[data-help="return-policy"][data-walk-current]').waitFor();
    await jump('Explain checkout and tracking');
    assert.equal(await page.locator('[data-editor=pageCopy] select').inputValue(), 'checkout');
    await jump('Preview, save and publish');
    await btn('Done').click();
    await btn('Save draft').click();
    await page.getByText('Draft saved privately').waitFor();
    await page.reload();
    await page.getByLabel('Headline',{exact:true}).waitFor();
    assert.equal(await page.getByLabel('Headline',{exact:true}).inputValue(),'Our cotton collection');
    for (const path of ['payments','settings','settings/domain','website/branding','billing','customers','reviews',
      'marketing/campaigns','marketing/coupons','marketing/email','marketing/whatsapp','marketing/abandoned-carts','analytics','ai']) {
      await go(path);
      await btn('Guide me').click();
      await page.locator('[data-walk-current]').first().waitFor();
      await fits(path);
      if (path === 'marketing/coupons') {
        await jump('Create a coupon');
        await btn('Create coupon').click();
        await jump('Set the discount');
      }
      if (path === 'marketing/campaigns') {
        await jump('Start from scratch');
        await btn('New campaign').click();
        await jump('Schedule the campaign');
      }
      await btn('Exit guide').click();
      assert.equal(await page.locator('[data-walk-current]').count(),0);
      console.log('Walked',path);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS seller page tours, bot, nested product/category, editable pages and draft',viewport.width);
  } catch (error) {
    await shot('failure');
    console.log('Failure on',new URL(page.url()).pathname,errors);
    throw error;
  }
};
