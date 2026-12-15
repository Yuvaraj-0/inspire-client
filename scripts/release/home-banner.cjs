const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function homeBanner({ web, call, newContext, mongoose }) {
  const { token } = await call('/auth/register', null, { email: 'banner@example.test', password: randomUUID() });
  const store = await call('/api/store', token, { name: 'Paper Studio', slug: 'paper-studio' });
  await call('/api/billing/development-plan', token, { plan: 'premium' });
  await mongoose.connection.collection('products').insertOne({
    storeId: new mongoose.Types.ObjectId(store._id), name: 'Journal', category: 'Desk',
    images: [], variants: [], basePrice: 300, createdAt: new Date(),
  });
  const page = await (await newContext({ reducedMotion: 'reduce' })).newPage();
  page.setDefaultTimeout(6500);
  const sizes = [[320, 568], [375, 667], [390, 844], [430, 800], [768, 1024], [1024, 768], [1280, 720], [1366, 768], [1440, 900]];
  const description = ('Discover paper, pens and desk essentials for every day.\n').repeat(10).slice(0, 500).trim();
  const path = '/s/paper-studio';
  const failures = [];
  let { catalog, revision } = await call('/api/seller/website', token);
  for (const { id } of catalog) {
    const saved = await call('/api/seller/website/publish', token, {
      revision,
      draft: {
        template: id,
        hero: { enabled: true, heading: 'The latest collection', subheading: description, buttonText: 'Shop the edit' },
        announcement: { enabled: true, text: 'Complimentary delivery on orders over ₹2,000' },
      },
    });
    revision = saved.revision;
    await page.goto(web + path);
    const hero = page.locator('[data-template="' + id + '"] .sf-hero');
    const cta = hero.getByRole('link', { name: 'Shop the edit' });
    const more = hero.getByRole('button', { name: 'Read more' });
    await more.waitFor();
    assert.equal(await cta.getAttribute('href'), path + '/products');
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const info = await cta.evaluate(async el => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const rect = el.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        const cover = el.closest('.sf-hero').querySelector('.sf-cover');
        return {
          top: Math.round(rect.top), bottom: Math.ceil(rect.bottom), hit: el.contains(hit),
          hero: Math.round(el.closest('.sf-hero').getBoundingClientRect().top),
          image: Math.round(cover.getBoundingClientRect().height),
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      if (info.bottom > height || info.top < 0 || !info.hit || info.overflow) failures.push({ id, width, height, ...info });
      if (process.env.STYLE_CAPTURE && [320, 390, 1366].includes(width)) {
        await page.screenshot({ path: process.env.STYLE_CAPTURE + '/' + id + '-' + width + '.jpg', animations: 'disabled' });
      }
    }
    await more.click();
    const dialog = page.getByRole('dialog', { name: 'More details' });
    await dialog.waitFor();
    assert.equal(await dialog.locator('.sf-full-description').textContent(), description);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await cta.click();
    await page.waitForURL(web + path + '/products');
    console.log('Verified description and CTA link', id);
  }
  console.table(failures);
  assert.equal(failures.length, 0, 'CTA must be visible and clickable without scrolling');
  console.log('PASS long descriptions, read more and product links', catalog.length, 'templates', sizes.length, 'viewports');
};
