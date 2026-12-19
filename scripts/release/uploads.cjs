const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createRequire } = require('node:module');
const path = require('node:path');
const sharp = createRequire(path.resolve(__dirname, '../../../server/package.json'))('sharp');

module.exports = async function uploads({ api, web, newContext, call, restartApi, viewport, mongoose }) {
  const email = 'images@example.test', password = randomUUID();
  const {token} = await call('/auth/register', null, {email,password});
  await call('/api/store', token, {name:'Image shop',slug:'image-shop'});
  await call('/api/billing/development-plan', token, {plan:'premium'});
  const page = await (await newContext({viewport})).newPage();
  page.setDefaultTimeout(8000);
  const photo = async (format,background) => ({
    name:'sample.' + format, mimeType:'image/' + format,
    buffer:await sharp({create:{width:36,height:24,channels:3,background}}).toFormat(format).toBuffer(),
  });
  const jpeg = await photo('jpeg','red'), png = await photo('png','yellow'), webp = await photo('webp','blue');
  const button = name => page.getByRole('button',{name,exact:true});
  const field = label => page.getByLabel(label,{exact:true});
  const pick = (label,files) => field(label).setInputFiles(files);
  const products = () => call('/api/seller/products',token);

  await page.goto(web + '/dashboard/products');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await button('Sign In').click();
  await button('Add product').click();
  await field('Product name').fill('Cotton shirt');
  await require('./add-category.cjs')(page,'shirts');
  await page.getByLabel('Base price').fill('120');
  await pick('Product photos',{...png,buffer:Buffer.from('bad photo')});
  await button('Save product').click();
  await page.getByRole('alert').filter({hasText:/valid JPEG/}).waitFor();
  assert.deepEqual(await products(),[]);
  assert.equal(await field('Product name').inputValue(),'Cotton shirt');
  await button('Remove').click();
  await pick('Product photos',[jpeg,png]);
  await button('Move new photo 2 earlier').click();
  await button('Add color').click();
  await page.getByLabel('Color name').fill('Blue');
  await field('Size').fill('M');
  await field('Stock').fill('4');
  await field('Price (₹)').fill('135');
  await pick('Variant photos',webp);
  await button('Save product').click();
  await button('Edit').waitFor();
  const [saved] = await products();
  assert.deepEqual(saved.images.map(src=>path.extname(src)),['.png','.jpeg']);
  assert.equal(path.extname(saved.variants[0].images[0]),'.webp');
  await restartApi();
  await page.reload();
  await button('Edit').click();
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('img[alt="Saved product photo"]')];
    return images.length === 3 && images.every(i=>i.naturalWidth===36);
  });
  await button('Remove').nth(1).click();
  await pick('Product photos',webp);
  await button('Save product').click();
  await button('Edit').waitFor();
  const [edited] = await products();
  assert.equal(edited.images[0],saved.images[0]);
  assert.equal(path.extname(edited.images[1]),'.webp');
  assert.deepEqual(edited.variants[0].images,saved.variants[0].images);
  assert.equal((await fetch(saved.images[1])).status,404);
  console.log('PASS invalid image retry, product photo order, variant mapping, restart, replacement and cleanup');

  await page.goto(web + '/dashboard/website');
  await pick('Desktop banner',jpeg);
  await pick('Mobile banner',webp);
  const expand = text => page.locator('summary',{hasText:text}).click();
  await expand('Slides & promotions');
  await button('Add promotion').click();
  await pick('Slide photo',png);
  await expand('Featured selection');
  await page.getByRole('checkbox',{name:/shirts/i}).check();
  await pick('Collection photo',webp);
  await expand('Story & social links');
  await pick('Story photo',jpeg);
  await expand('Search & sharing');
  await pick('Sharing photo',png);
  let attempts = 0;
  await page.route('**/api/seller/website/upload', route => ++attempts === 4
    ? route.fulfill({status:502,contentType:'application/json',body:'{"error":"Interrupted upload"}'})
    : route.continue());
  await button('Publish').click();
  await page.getByText('Interrupted upload').waitFor();
  assert.equal((await call('/api/public/image-shop/website')).hero.desktopImage,'');
  await button('Publish').click();
  await page.getByText('Published to your storefront').waitFor();
  assert.equal(attempts,7);
  const root = '/api/seller/website';
  const {draft,templates,revision} = await call(root,token);
  const urls = [draft.hero.desktopImage,draft.hero.mobileImage,draft.homepage.promotionalBanners[0].image,
    draft.homepage.featuredCategorySections[0].image,draft.about.image,draft.seo.socialSharingImage];
  assert.equal(new Set(urls).size,6);
  for (const src of urls) {
    assert.ok(src.startsWith(api + '/local-images/'));
    const response = await fetch(src);
    assert.equal(response.status,200);
    assert.equal((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width,36);
  }
  console.log('PASS banners, promotion, category, story and sharing photos, including partial failure and retry');
  assert.equal(templates.length,17);
  const guest = await (await newContext({viewport,reducedMotion:'reduce'})).newPage();
  guest.setDefaultTimeout(9000);
  let rev = revision;
  for (const {id} of templates) {
    const result = await call(root+'/publish',token,{revision:rev,draft:{template:id}});
    rev = result.revision;
    await guest.goto(web + '/s/image-shop');
    await guest.locator('[data-template="'+id+'"] .sf-hero').first().waitFor();
    for (const width of [1280,390]) {
      await guest.setViewportSize({width,height:900});
      await guest.waitForFunction(src => [...document.querySelectorAll('.sf-hero img')].some(
        img => img.currentSrc === src && img.naturalWidth === 36),width===1280 ? urls[0] : urls[1]);
    }
  }
  console.log('PASS all seventeen templates load the published desktop and mobile banners');

  // The legacy editor has its own multipart builder. Only the dedicated fixture store is marked legacy.
  assert.match(mongoose.connection.name,/^release_browser_[0-9a-f]{32}$/);
  await mongoose.connection.collection('users').updateOne({email},{$set:{role:'admin'}});
  await mongoose.connection.collection('stores').updateOne({slug:'image-shop'},{$set:{legacy:true}});
  await call('/categories',token,{name:'shirts'});
  await page.goto(web+'/admin/products');
  await button('Add Product').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Product name').fill('Legacy tee');
  await dialog.getByPlaceholder('Base Price').fill('240');
  await dialog.getByText('Select category').click();
  await page.getByRole('option',{name:'shirts'}).click();
  await dialog.locator('input[type=file]').first().setInputFiles(jpeg);
  await button('Add Color Variant').click();
  await button('Add Color Variant').click();
  await dialog.getByPlaceholder('e.g. Midnight Blue').last().fill('Navy');
  const chooser = page.waitForEvent('filechooser');
  await button('Upload').last().click();
  await (await chooser).setFiles(webp);
  await dialog.getByAltText('Preview of sample.webp').waitFor();
  await dialog.getByPlaceholder('e.g. Midnight Blue').first().locator('../..').getByRole('button').click();
  await button('Create Product').click();
  await dialog.waitFor({state:'hidden'});
  const legacy = (await products()).find(p=>p.name==='Legacy tee');
  assert.equal(path.extname(legacy.images[0]),'.jpeg');
  assert.equal(legacy.variants[0].color,'Navy');
  assert.equal(path.extname(legacy.variants[0].images[0]),'.webp');
  console.log('PASS legacy editor retains the intended variant after deleting a previous color');
};
