const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const addCategory = require('./add-category.cjs');

module.exports = async function sellerTools({ web, call, newContext, viewport }) {
  const email = 'tools@example.test',
    password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { name: 'Studio Nova', slug: 'studio-nova' });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(8000);
  const dialog = page.getByRole('dialog');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const close = async () => {
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
  };
  const capture = async (name, modal = false) => {
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      name + ' page overflows ' + viewport.width,
    );
    if (modal)
      assert.ok(
        await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth && d.offsetWidth <= innerWidth),
        name + ' dialog overflows ' + viewport.width,
      );
    if (process.env.STYLE_CAPTURE) {
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => Number.isFinite(a.effect.getTiming().iterations))
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      await page.screenshot({
        path: process.env.STYLE_CAPTURE + '/' + name + viewport.width + '.jpg',
        quality: 85,
      });
    }
  };
  await page.goto(web + '/dashboard/products');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await button('Sign In').click();
  await button('Add product').click();
  const name = page.getByLabel('Product name');
  const category = page.getByRole('combobox', { name: 'Category', exact: true });
  await name.fill('Linen shirt');
  await page.getByLabel('Base price').fill('100');
  await category.getByText('Add a category first').waitFor({ state: 'attached' });
  await capture('editor-empty');
  for (const [plan, expected] of [
    ['free', 1],
    ['basic', 2],
    ['premium', 3],
    ['free', 1],
  ]) {
    await call('/api/billing/development-plan', token, { plan });
    await button('Support').click();
    await dialog.getByText(plan + ' plan', { exact: true }).waitFor();
    const message = 'Filters & size #2';
    await dialog.getByLabel('What went wrong?').fill(message);
    const links = dialog.getByRole('link');
    await dialog.getByText('developer@example.test', { exact: true }).waitFor();
    if (plan === 'free') {
      assert.equal(await dialog.getByText('@developer.test', { exact: true }).count(), 0);
      assert.equal(await dialog.getByText('+12025550118', { exact: true }).count(), 0);
    }
    assert.equal(await links.count(), expected);
    const mail = new URL(await links.nth(0).getAttribute('href'));
    assert.equal(mail.protocol, 'mailto:');
    assert.equal(mail.pathname, 'developer@example.test');
    assert.ok(mail.searchParams.get('body').includes(message));
    if (expected >= 2) {
      await dialog.getByText('@developer.test', { exact: true }).waitFor();
      const chat = new URL(await links.nth(1).getAttribute('href'));
      assert.equal(chat.origin + chat.pathname, 'https://wa.me/12025550119');
      assert.ok(chat.searchParams.get('text').includes(message));
    }
    if (expected === 3) {
      assert.equal(await links.nth(2).getAttribute('href'), 'tel:+12025550118');
      await dialog.getByText('+12025550118', { exact: true }).waitFor();
      await capture('support', true);
      await button('Send to support inbox').click();
      await dialog.getByText('Report sent to the support inbox.').waitFor();
    }
    await close();
    assert.equal(await name.inputValue(), 'Linen shirt');
  }
  await addCategory(page, 'Shirts');
  await addCategory(page, 'Bags');
  assert.equal((await call('/api/seller/products', token)).length, 0);
  await category.selectOption('shirts');
  assert.equal(await name.inputValue(), 'Linen shirt');
  await capture('editor');
  await button('Save product').click();
  await button('Edit').waitFor();
  await page.reload();
  await button('Manage categories').click();
  await button('Rename shirts').waitFor();
  assert.ok(await button('Delete shirts').isDisabled());
  await capture('manage', true);
  await button('Rename shirts').click();
  await dialog.getByLabel('Category name').fill('Tops');
  await button('Save name').click();
  await button('Rename tops').waitFor();
  await close();
  await page.locator('.sd-record').getByText('tops', { exact: true }).waitFor();
  await button('Edit').click();
  await category.getByText('tops').waitFor({ state: 'attached' });
  assert.equal(await category.inputValue(), 'tops');
  await button('Manage categories').click();
  await button('Rename tops').click();
  await dialog.getByLabel('Category name').fill('Tees');
  await button('Save name').click();
  await button('Rename tees').waitFor();
  await button('Delete bags').click();
  await button('Confirm deletion').click();
  await dialog.getByText('Category deleted.').waitFor();
  await close();
  assert.equal(await category.inputValue(), 'tees');
  await button('Save product').click();
  await button('Edit').waitFor();
  await page.reload();
  await button('Edit').waitFor();
  assert.deepEqual(await call('/api/seller/categories', token), [{ name: 'tees', count: 1 }]);
  assert.equal((await call('/api/seller/products', token))[0].category, 'tees');
  await capture('products');
  console.log(
    'Support channels, inbox, drafts, category management and product editing passed at width',
    viewport.width,
  );
};
