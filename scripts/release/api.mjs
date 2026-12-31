// Child process. The parent supplies only disposable connection details and synthetic keys.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import dns from 'node:dns/promises';
import { readFile } from 'node:fs/promises';
const require = createRequire(resolve('package.json'));
const mongoose = require('mongoose');
await import('./cloudinary.mjs');
await import('./razorpay.mjs');
if (process.env.FIXTURE_DOMAIN === 'true') {
  let challenge;
  const approved = async () => JSON.parse(await readFile(process.env.FIXTURE_STATE, 'utf8')).approved;
  dns.resolveTxt = async name => name === '_dodomain-challenge.shop.florastore.in' && await approved()
    ? [[challenge]] : [];
  globalThis.fetch = async (input, init) => {
    const url = new URL(input);
    if (url.href === 'https://app.dodomain.io/api/v1/sessions') {
      const { records, domain } = JSON.parse(init.body);
      if (domain !== 'florastore.in' || records[1].host !== '_dodomain-challenge.shop') return new Response(null,{status:400});
      challenge = records[1].value;
      return Response.json({ connectUrl:'https://app.dodomain.io/connect/dd_sess_fixture' });
    }
    if (url.origin !== 'https://api.vercel.com') throw Error('External request blocked');
    if (url.pathname.endsWith('/config')) return Response.json({
      recommendedCNAME:[{ rank:1, value:'edge.vercel-dns.com.' }], misconfigured:!await approved(),
    });
    return Response.json({ name:'shop.florastore.in', verified:true });
  };
}
if (process.env.FIXTURE_GUIDE === 'true') {
  const previous = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (input !== 'https://api.openai.com/v1/responses') return previous(input, init);
    const { question } = JSON.parse(JSON.parse(init.body).input);
    if (question === 'Website offline') return new Response(null, {status:503});
    const text = JSON.stringify({ id:'product', answer:'Use Manage to add a category.' });
    return Response.json({ output:[{ content:[{ type:'output_text', text }] }] });
  };
}
const { app } = await import(pathToFileURL(resolve('server.js')));
await mongoose.connect(process.env.MONGODB_URI);
await Promise.all(Object.values(mongoose.models).map(model => model.init()));
const listener = app.listen(31287, '127.0.0.1', () => process.send('listening'));
process.on('disconnect', () => listener.close(() => process.exit()));
