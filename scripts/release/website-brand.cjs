const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function websiteBrand({ web, api, call, newContext, viewport }) {
  const email = 'brand@example.test', password = randomUUID();
  const { token } = await call('/auth/register', null, {email, password});
  const slug = 'indigo-works';
  await call('/api/store', token, {name:'Indigo Works', slug});
  const desktop = viewport.width > 1000;
  if (desktop) await call('/api/billing/development-plan', token, {plan:'premium'});
  const context = await newContext({viewport, reducedMotion:'reduce'});
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const click = name => page.getByRole('button',{name,exact:true}).click();
  const settings = () => call('/api/store/me', token);
  async function capture(name) {
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), true, name);
    if (process.env.STYLE_CAPTURE) await page.screenshot({
      path:process.env.STYLE_CAPTURE+'/'+name+viewport.width+'.jpg', quality:85,
    });
  }
  await page.goto(web + '/dashboard/website');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await click('Sign In');
  await page.getByRole('button',{name:'Upload logo'}).waitFor();
  await page.locator('.tg-row .sf-mark img').first().waitFor({state:'attached'});
  await capture('brand-editor');
  await page.getByLabel('Headline').fill('An unpublished headline');
  const png = await page.evaluate(()=>{
    const c=document.createElement('canvas');
    c.width=c.height=512;
    const ctx=c.getContext('2d');
    ctx.fillStyle='#1e215a';
    ctx.fillRect(0,0,512,512);
    ctx.fillStyle='#e1f790';
    ctx.font='bold 224px sans-serif';
    ctx.fillText('IW',100,330);
    return c.toDataURL().split(',')[1];
  });
  await page.getByLabel('Choose store logo').setInputFiles({
    name:'logo.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')
  });
  await click('Apply crop');
  // Thumbnails are lazy and may have moved off screen during the crop.
  await page.locator('[data-design="orbit"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('.tg-row .sf-mark img')?.src.startsWith('blob:'));
  assert.equal((await settings()).logo,'');
  await page.evaluate(()=>window.scrollTo(0,0));
  await capture('brand-pending');
  let uploads = 0;
  page.on('request', req=>{if (req.url()===api+'/api/seller/website/upload' && req.method()==='POST') uploads++;});
  await page.route('**/api/store/me', async route=>{
    if (route.request().method()!=='PUT') return route.continue();
    assert.deepEqual(Object.keys(route.request().postDataJSON()),['logo']);
    await route.fulfill({status:503,contentType:'application/json',body:'{"error":"Please retry saving"}'});
  });
  await click('Save logo');
  await page.getByText('Please retry saving').waitFor();
  assert.equal((await settings()).logo,'');
  await page.unroute('**/api/store/me');
  await click('Save logo');
  await page.getByText('Store logo updated').waitFor();
  assert.equal(uploads,1);
  const {logo}=await settings();
  assert.ok(logo.startsWith(api+'/local-images/'));
  assert.equal(await page.getByLabel('Headline').inputValue(),'An unpublished headline');
  const root = '/api/seller/website';
  const {templates,revision} = await call(root,token);
  assert.notEqual((await call('/api/public/'+slug+'/website')).hero.heading,'An unpublished headline');
  await click('Save draft');
  await page.getByText('Draft saved privately').waitFor();
  await page.reload();
  await page.waitForFunction(url=>document.querySelector('.store-logo-preview img')?.src===url,logo);
  const guest = await (await newContext({viewport,reducedMotion:'reduce'})).newPage();
  guest.setDefaultTimeout(7000);
  let rev=revision+1;
  for (const {id} of templates) {
    rev = (await call(root+'/publish',token,{revision:rev,draft:{template:id}})).revision;
    await guest.setViewportSize(viewport);
    await guest.goto(web+'/s/'+slug);
    await guest.waitForFunction(url=>['.sf-header','.sf-footer'].every(selector=>{
      const img=document.querySelector(selector+' .sf-mark img');
      return img && img.src===url && img.naturalWidth===512 && img.offsetWidth>=26;
    }),logo);
    assert.ok(await guest.evaluate(url=>[...document.querySelectorAll('link[rel=icon]')].some(icon=>icon.href===url),logo));
    await guest.setViewportSize({width:320,height:760});
    await guest.getByRole('button',{name:'Open menu'}).click();
    await guest.waitForFunction(url=>document.querySelector('.sf-drawer .sf-mark img')?.src===url,logo);
    await guest.keyboard.press('Escape');
  }
  await click('Remove');
  await click('Save logo');
  await page.getByText('Store monogram restored').waitFor();
  assert.equal((await settings()).logo,'');
  await guest.reload();
  await guest.waitForFunction(()=>document.querySelector('.sf-header .sf-mark img')?.src.startsWith('data:image/svg+xml'));
  console.log('PASS logo crop, retry, draft separation, reload, favicon, header, footer, menu and fallback',templates.length,viewport.width);
};
