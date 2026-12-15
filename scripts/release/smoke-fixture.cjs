const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { promisify } = require('node:util');
const path = require('node:path');
const exec = promisify(execFile);

// This setup runs only inside the disposable release harness. The smoke CLI itself only reads.
module.exports = async function verifySmoke({ api, web, call }) {
  const { token } = await call('/auth/register', null, { email: 'smoke@example.test', password: randomUUID() });
  const slug = 'smoke-store';
  await call('/api/store', token, { name: 'Smoke Store', slug });
  const product = await call('/api/seller/products', token, { name: 'Fixture shirt', category: 'shirts', basePrice: 100 });
  const run = (origin, ...fixture) => exec(process.execPath,
    [path.join(__dirname, 'staging-smoke.mjs'), '--client', web, '--api', origin, ...fixture], { timeout: 120_000 });

  const full = await run(api, '--slug', slug, '--product', product.id);
  assert.match(full.stdout, /6 passed, 0 failed, 0 skipped/);
  console.log(full.stdout.trim());

  const basic = await run(api);
  assert.match(basic.stdout, /5 passed, 0 failed, 1 skipped/);
  console.log('PASS omitted product fixture reported as skipped');

  // The SPA origin serves HTML at /. A 200 status here must still fail health.
  await assert.rejects(run(web), error => error.code === 1 && /FAIL API health — expected a JSON response/.test(error.stdout));
  console.log('PASS incorrect API origin rejected with exit 1');
};
