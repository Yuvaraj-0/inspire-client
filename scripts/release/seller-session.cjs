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
  // Lose connectivity after the page loads, while the session check is in flight.
  await page.route('**/auth/me', async (route) => {
    await page.context().setOffline(true);
    await route.abort('internetdisconnected');
  }, { times: 1 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('You’re offline').waitFor();
  await page.context().setOffline(false);
  await button('Refresh billing').waitFor();
  // Dropped connections and a proxy warming up must recover without another login.
  await page.route('**/auth/me', (route) => route.abort(), { times: 1 });
  await page.reload();
  await page.getByText('Reconnecting to your dashboard').waitFor();
  await button('Refresh billing').waitFor();
  await page.route('**/auth/me', (route) => route.fulfill({ status: 502, body: 'Gateway error' }), { times: 1 });
  await page.reload();
  await page.getByText('Reconnecting to your dashboard').waitFor();
  await button('Refresh billing').waitFor();
  await page.route('**/auth/me', (route) => route.fulfill({ status: 503 }), { times: 3 });
  await page.reload();
  await page.getByText('Sign-in is temporarily unavailable').waitFor({ timeout: 15000 });
  await page.getByRole('link', { name: 'Email support' }).waitFor();
  assert.equal(await page.getByRole('navigation', { name: 'Seller navigation' }).count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await button('Retry').click();
  await button('Refresh billing').waitFor();
  // A voluntary fresh login must keep the intended page without claiming expiry.
  await page.route('**/auth/me', (route) => route.fulfill({ status: 403 }), { times: 1 });
  await page.reload();
  await page.getByText('The sign-in check was blocked').waitFor();
  await button('Sign in again').click();
  await page.waitForURL('**/signin?returnTo=/dashboard/billing');
  assert.equal(await page.getByText(/session.*expired/i).count(), 0);
  assert.ok(await page.evaluate(() => !localStorage.getItem('token')));
  await login();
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
  console.log('Seller session recovery, automatic and manual retries, fresh login, expiry and cross-tab sign-out passed.');
};
