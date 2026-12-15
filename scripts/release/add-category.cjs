const assert = require('node:assert/strict');

module.exports = async function addCategory(page, name) {
  await page.getByRole('button', { name: 'Manage categories', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('New category').fill(name);
  await dialog.getByRole('button', { name: 'Add category', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(
    await page.getByRole('combobox', { name: 'Category', exact: true }).inputValue(),
    name.toLowerCase(),
  );
};
