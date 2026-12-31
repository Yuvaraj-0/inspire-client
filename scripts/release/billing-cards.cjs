const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function pricing({ web, newContext, viewport, call }) {
  const email = 'billing-cards@example.test',
    password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { name: 'Paper Studio', slug: 'paper-studio' });
  for (let n = 0; n < 4; n++)
    await call('/api/seller/products', token, { name: 'Notebook ' + n, category: 'books', basePrice: 120 });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(9000);
  const issues = [];
  page.on('pageerror', (e) => issues.push(e.name));
  page.on('request', (req) => {
    if (/razorpay\.com|\/api\/billing\/(subscribe|development-plan)/.test(req.url()))
      issues.push('Unexpected billing action');
  });
  await page.goto(web + '/dashboard/billing');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.getByText('4 of 10 products').waitFor();
  await page.getByText('6 available', { exact: true }).waitFor();
  const cards = page.getByRole('article');
  const button = (scope, name) => scope.getByRole('button', { name, exact: true });
  const capture = async (name) => {
    if (process.env.STYLE_CAPTURE)
      await page.screenshot({
        path: process.env.STYLE_CAPTURE + '/' + name + '.jpg',
        quality: 85,
        fullPage: true,
        animations: 'disabled',
      });
  };
  const widths = [320, 375, 390, 768, 961, 1024, 1121, 1280, 1440];
  const checkWidth = async (width) => {
    await page.setViewportSize({ width, height: 900 });
    const wrap = await page.evaluate(() =>
      [...document.querySelectorAll('.bp-trigger > span:first-of-type, .bp-head h3, .bp-badges > span')]
        .filter((e) => e.offsetHeight > parseFloat(getComputedStyle(e).lineHeight) * 1.7)
        .map((e) => e.textContent.slice(0, 40)),
    );
    assert.deepEqual(wrap, [], 'Wrapped plan or feature labels at ' + width + ': ' + wrap.join(', '));
    const overflow = await page.evaluate(() =>
      [...document.querySelectorAll('.bp-billing button, .bp-billing article, .bp-head, .bp-billing a')]
        .filter((e) => e.offsetWidth && e.scrollWidth > e.clientWidth + 1)
        .map((e) => e.textContent.slice(0, 40)),
    );
    assert.deepEqual(overflow, [], 'Overflows at ' + width + ': ' + overflow.join(', '));
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Page overflows at ' + width,
    );
  };
  for (const width of widths) {
    await checkWidth(width);
    const [free, basic, premium] = await cards.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().toJSON()),
    );
    if (width >= 768) {
      assert.equal(free.y, basic.y);
      assert.equal(basic.y, premium.y);
      assert.ok(free.right <= basic.x && basic.right <= premium.x);
      assert.ok(Math.abs(free.width - basic.width) < 1 && Math.abs(free.width - premium.width) < 1);
    } else {
      assert.ok(free.bottom <= basic.y && basic.bottom <= premium.y);
    }
    await capture('plans-' + width);
  }
  if (process.env.STYLE_CAPTURE) {
    await page
      .locator('.bp-plans')
      .screenshot({ path: process.env.STYLE_CAPTURE + '/comparison.jpg', animations: 'disabled' });
  }
  const first = cards.first().getByRole('button', { name: /Store & products/ });
  await first.focus();
  await first.press('Enter');
  const limit = cards.first().getByRole('button', { name: /Product limit/ });
  await limit.focus();
  await limit.press('Space');
  await page.getByText(/List up to 10 products/).waitFor();
  await limit.press('Enter');
  await first.press('Space');
  await limit.waitFor({ state: 'hidden' });

  // Exercise all disclosures without animation timeouts. Verify the open content is connected to its trigger.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let previous = [];
  let total = 0;
  for (const [index, tier] of ['Free', 'Basic', 'Premium'].entries()) {
    const card = cards.nth(index);
    assert.equal(await card.getAttribute('aria-label'), tier);
    await button(card, 'Expand all features').click();
    const rows = card.locator('.bp-feature button');
    await rows.first().waitFor();
    const labels = await rows.evaluateAll((nodes) => nodes.map((b) => b.querySelector('span').textContent));
    assert.equal(labels.length, [33, 34, 62][index], tier + ' feature count');
    await card.getByText(labels.length + ' features', { exact: true }).waitFor();
    assert.deepEqual(
      labels.filter((label) => previous.includes(label)),
      previous,
    );
    previous = labels;
    assert.ok(labels.includes("WhatsApp ordering"));
    assert.equal(labels.includes("WhatsApp support"), index > 0);
    for (const label of ['Discount coupons', 'Online payments', 'Wishlist', 'Direct phone support',
      'Recovery emails', 'Bulk email', 'Bulk WhatsApp', 'Personalized products'])
      assert.equal(labels.includes(label), tier === 'Premium');
    assert.equal(await card.locator('[data-indicator=locked],[data-indicator=unavailable]').count(), 0);
    if (tier !== 'Premium') assert.doesNotMatch(await card.innerText(), /Premium|Analytics & AI|Marketing/i);
    assert.equal(await card.locator('.bp-group[data-state=open]').count(), tier === 'Premium' ? 7 : 6);
    assert.equal(await card.locator('.bp-feature[data-state=open]').count(), 0);
    assert.equal(
      await card.locator('.bp-value[data-indicator=value]').nth(1).innerText(),
      ['10', '100', 'Unlimited'][index],
    );
    assert.equal(
      await card.locator('.bp-value[data-indicator=value]').nth(2).innerText(),
      ['1', '6', '17'][index],
    );
    for (const width of widths) await checkWidth(width);
    for (let i = 0; i < labels.length; i++) {
      const row = rows.nth(i);
      await row.click();
      assert.equal(await row.getAttribute('aria-expanded'), 'true');
      assert.equal(await card.locator('.bp-feature[data-state=open]').count(), 1);
      assert.ok(
        await row.evaluate((b) => {
          const detail = document.getElementById(b.getAttribute('aria-controls'));
          return detail?.offsetHeight > 0 && detail.textContent.trim().length > 0;
        }),
      );
      total++;
    }
    await button(card, 'Collapse all features').click();
    await rows.first().waitFor({ state: 'hidden' });
    assert.equal(await card.locator('.bp-group[data-state=open]').count(), 0);
  }
  await cards
    .last()
    .getByRole('button', { name: /Orders & payments/ })
    .click();
  await cards
    .last()
    .getByRole('button', { name: /Online payments/ })
    .click();
  await checkWidth(320);
  await capture('payment-preview');
  const faq = page.locator('.bp-faq button');
  assert.equal(await faq.count(), 8);
  for (const question of await faq.all()) {
    await question.click();
    assert.equal(await question.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('.bp-faq button[aria-expanded=true]').count(), 1);
  }
  assert.deepEqual(issues, []);
  console.log(
    'PASS all ' +
      total +
      ' feature rows, tier order, limits, usage, keyboard, sections, FAQ, nine widths and no payment or plan change.',
  );
};
