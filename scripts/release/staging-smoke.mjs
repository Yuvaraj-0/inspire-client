import { parseArgs } from 'node:util';
import { chromium } from 'playwright';

const timeout = 10_000;
class CheckFailure extends Error {}
function requireCheck(condition, message) {
  if (!condition) throw new CheckFailure(message);
}

function readOrigin(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' ||
      url.username || url.password || url.search || url.hash) throw new Error();
  return url.origin;
}

async function readJson(response, status) {
  requireCheck(response.status === status, `expected HTTP ${status}, received ${response.status}`);
  requireCheck(/^application\/json\b/i.test(response.headers.get('content-type') || ''), 'expected a JSON response');
  try { return await response.json(); }
  catch { throw new CheckFailure('invalid or incomplete JSON response'); }
}

async function smoke({ client, api, slug, product }) {
  const counts = { pass: 0, fail: 0, skip: 0 };
  async function check(label, operation) {
    if (!operation) {
      counts.skip++;
      console.log('SKIP', label, '— supply --slug and --product');
      return;
    }
    try {
      await operation();
      counts.pass++;
      console.log('PASS', label);
    } catch (error) {
      counts.fail++;
      // Browser and network exception text may contain full URLs and headers.
      console.log('FAIL', label, '—', error instanceof CheckFailure ? error.message : 'request or browser action failed or timed out');
    }
  }

  const request = (path, options = {}) => fetch(api + path, {
    ...options, redirect: 'manual', signal: AbortSignal.timeout(timeout),
  });
  const seller = '/api/seller/overview';
  const preflight = origin => request(seller, { method: 'OPTIONS', headers: {
    Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization',
  } });
  await check('API health', async () => {
    const body = await readJson(await request('/'), 200);
    requireCheck(body?.message?.startsWith?.('Nextlevell API is running'), 'unexpected health payload');
  });
  await check('Allowed CORS preflight', async () => {
    const res = await preflight(client);
    requireCheck(res.status === 204, `expected HTTP 204, received ${res.status}`);
    requireCheck(res.headers.get('access-control-allow-origin') === client, 'client origin mismatch');
    const includes = (header, value) => (res.headers.get(header) || '').toLowerCase().split(',').some(v => v.trim() === value);
    requireCheck(includes('access-control-allow-methods', 'get') && includes('access-control-allow-headers', 'authorization'),
      'GET with Authorization was not allowed');
  });
  await check('Unrelated origin rejected', async () => {
    const res = await preflight(client === 'https://unrelated.invalid' ? 'https://other.invalid' : 'https://unrelated.invalid');
    const body = await readJson(res, 403);
    requireCheck(typeof body?.error === 'string' && body.error && !res.headers.has('access-control-allow-origin'), 'unexpected denial response');
  });
  await check('Signed-out seller API', async () => {
    const body = await readJson(await request(seller, { headers: { Origin: client } }), 401);
    requireCheck(typeof body?.error === 'string' && body.error, 'expected a JSON sign-in error');
  });

  let browser;
  async function openPage() {
    try { browser ||= await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, timeout }); }
    catch { throw new CheckFailure('Chromium could not start. Check the Playwright installation or CHROMIUM_PATH'); }
    const page = await browser.newPage({ serviceWorkers: 'block' });
    page.setDefaultTimeout(timeout);
    await page.context().route('**/*', route => {
      const req = route.request();
      const allowed = [client, api].includes(new URL(req.url()).origin) && ['GET', 'HEAD', 'OPTIONS'].includes(req.method());
      return allowed ? route.continue() : route.abort();
    });
    return page;
  }
  function verifyDocument(res, expected) {
    requireCheck(res?.status() === 200 && res.url() === expected && /^text\/html\b/i.test(res.headers()['content-type'] || ''),
      'deep link did not serve the SPA document at the requested URL');
  }
  try {
    await check('Billing link preserves sign-in destination', async () => {
      const page = await openPage();
      const url = client + '/dashboard/billing';
      verifyDocument(await page.goto(url, { waitUntil: 'domcontentloaded' }), url);
      await page.waitForURL(u => u.origin === client && u.pathname === '/signin' && u.searchParams.get('returnTo') === '/dashboard/billing');
      await page.getByRole('button', { name: 'Sign In', exact: true }).waitFor();
    });
    await check('Fixture product opens and survives refresh', product && (async () => {
      const path = '/api/public/' + slug + '/products/' + product;
      const expected = await readJson(await request(path), 200);
      requireCheck(expected?.id === product && typeof expected.name === 'string' && expected.name.trim(), 'unexpected fixture product identity');
      const page = await openPage();
      const url = client + '/s/' + slug + '/products/' + product;
      for (const navigate of [() => page.goto(url, { waitUntil: 'domcontentloaded' }), () => page.reload({ waitUntil: 'domcontentloaded' })]) {
        const [document, data] = await Promise.all([navigate(), page.waitForResponse(r => r.url() === api + path)]);
        verifyDocument(document, url);
        requireCheck(data.status() === 200, 'browser could not read the fixture from the supplied API');
        await page.getByRole('heading', { level: 1, name: expected.name, exact: true }).waitFor();
      }
    }));
  } finally { await browser?.close(); }
  console.log(`Summary: ${counts.pass} passed, ${counts.fail} failed, ${counts.skip} skipped`);
  return counts.fail ? 1 : 0;
}

let options;
try {
  const { values } = parseArgs({ options: Object.fromEntries(['client', 'api', 'slug', 'product'].map(key => [key, { type: 'string' }])) });
  if (values.slug !== undefined || values.product !== undefined) {
    if (!/^[a-z0-9-]{3,30}$/.test(values.slug || '') || !/^[a-f\d]{24}$/i.test(values.product || '')) throw new Error();
  }
  options = { client: readOrigin(values.client), api: readOrigin(values.api), slug: values.slug, product: values.product?.toLowerCase() };
} catch {
  console.error('Usage: smoke:staging -- --client <origin> --api <origin> [--slug <slug> --product <24-hex-id>]');
  process.exitCode = 2;
}
if (options) {
  try { process.exitCode = await smoke(options); }
  catch { console.error('FAIL smoke runner could not complete'); process.exitCode = 1; }
}
