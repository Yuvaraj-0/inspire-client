const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

module.exports = async function sellerSession({ web, call, newContext, viewport, restartApi }) {
  const email = 'session@example.test',
    password = randomUUID();
  const { token } = await call('/auth/register', null, { email, password });
  await call('/api/store', token, { name: 'Session Shop', slug: 'session-shop' });
  await call('/api/billing/development-plan', token, { plan: 'premium' });
  const page = await (await newContext({ viewport })).newPage();
  page.setDefaultTimeout(8000);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const nav = (name) =>
    page.getByRole('navigation', { name: 'Seller navigation' }).getByRole('link', { name, exact: true }).click();
  async function login() {
    await page.locator('input[type=email]').fill(email);
    await page.locator('input[type=password]').fill(password);
    await button('Sign In').click();
  }
  await page.goto(web + '/dashboard/products');
  await login();
  await button('Add product').waitFor();

  await restartApi(false);
  await nav('Orders');
  await page.getByText(/No orders yet/).waitFor();
  await restartApi(true);
  const rejected = page.waitForResponse(
    (r) => r.url().endsWith('/api/billing/me') && r.request().method() === 'GET',
  );
  await nav('Billing');
  assert.equal((await rejected).status(), 401);

  await page.waitForURL('**/signin?returnTo=/dashboard/billing');
  await page.getByText(/session.*expired/i).waitFor();
  await login();
  await page.waitForURL('**/dashboard/billing');
  await button('Refresh billing').waitFor();
  await page.reload();
  await button('Refresh billing').waitFor();
  // Connection errors must allow recovery with the same sign-in.
  await page.route('**/auth/me', (route) => route.abort(), { times: 1 });
  await page.reload();
  await page.getByText(/couldn’t check your seller session/i).waitFor();
  await button('Retry').click();
  await button('Refresh billing').waitFor();
  await page.route(
    '**/api/seller/overview',
    (route) => route.fulfill({ status: 503, json: { error: 'Temporary failure' } }),
    { times: 1 },
  );
  await nav('Overview');
  await button('Retry').click();
  await page.getByText('Recent orders').waitFor();
  await restartApi(true);
  await page.reload();
  await page.waitForURL('**/signin?returnTo=/dashboard');
  await page.getByText(/session.*expired/i).waitFor();
  await login();
  await page.getByText('Recent orders').waitFor();
  const other = await page.context().newPage();
  await other.goto(web + '/dashboard/billing');
  await other.getByRole('button', { name: 'Refresh billing' }).waitFor();
  await button('Sign out').click();
  await page.waitForURL('**/signin?returnTo=/dashboard');
  await other.waitForURL('**/signin?returnTo=/dashboard/billing');
  assert.equal(await other.getByRole('navigation', { name: 'Seller navigation' }).count(), 0);
  console.log('Seller session recovery, return to billing, reload, network retry and cross-tab sign-out passed.');
};
