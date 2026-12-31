// Public storefront and sign-in proxy only. Custom hostnames keep their
// direct, origin-checked Render requests. No seller or platform APIs here.
import upstream from '../apiOrigin.js';
const site = 'https://techvstore.vercel.app';
const allowed = new Map([
  ['/api/billing/plans', 'GET'],
  ['/auth/providers', 'GET'], ['/auth/me', 'GET'], ['/auth/email/config', 'GET'],
  ['/auth/login', 'POST'], ['/auth/register', 'POST'],
  ['/auth/email/request', 'POST'], ['/auth/email/confirm', 'POST'],
]);
const responseHeaders = {
  'cache-control': 'private, no-store',
  'content-type': 'application/json; charset=utf-8',
  'x-content-type-options': 'nosniff',
};
function error(status, message) {
  return Response.json({ error: message }, { status, headers: responseHeaders });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const { headers, method } = request;
    const origin = headers.get('origin');
    const source = headers.get('sec-fetch-site');
    if (url.origin !== site || (origin && origin !== site) ||
        (source && source !== 'same-origin' && source !== 'none') ||
        (method !== 'GET' && origin !== site)) {
      return error(403, 'Use the storefront to make this request.');
    }

    const path = url.searchParams.get('path') || '';
    const pathname = path.split('?', 1)[0];
    const shop = /^\/api\/public\/[a-z0-9-]{3,30}(?:\/[a-zA-Z0-9_-]+)*\/?$/.test(pathname);
    if (path.includes('#') || path.length > 4096 ||
        (shop ? !['GET','POST','PUT','PATCH','DELETE'].includes(method) : allowed.get(pathname) !== method)) {
      return error(404, 'Store route not found');
    }
    const target = new URL(path, upstream);
    if (target.origin !== upstream || target.pathname !== pathname) return error(400, 'Invalid store route');

    // Bearer sessions are verified by the existing API. No browser cookies,
    // forwarding headers, or client-supplied destinations cross this boundary.
    const pass = new Headers({accept:'application/json'});
    const auth = headers.get('authorization');
    if (pathname !== '/api/billing/plans' && auth?.startsWith('Bearer ')) pass.set('authorization', auth);
    if (shop && /\/orders\/[0-9a-f]{24}\/returns(?:\/|$)/.test(pathname) && /^Return [0-9a-f]{64}$/.test(auth || '')) {
      pass.set('authorization', auth);
    }
    const designKey=headers.get('x-design-key');
    if(shop&&/^\/api\/public\/[a-z0-9-]+\/(products\/[0-9a-f]{24}\/designs(?:\/|$)|checkout\/quote$|orders$|premium\/(payments|restore|recovery)$)/.test(pathname)&&/^[a-f0-9]{64}$/.test(designKey||''))pass.set('x-design-key',designKey);
    const type = headers.get('content-type');
    if (request.body && !/^(?:application\/json|multipart\/form-data)(?:;|$)/i.test(type || '')) {
      return error(415, 'Unsupported request format');
    }
    if (type) pass.set('content-type', type);
    const authRequest = pathname.startsWith('/auth/');
    try {
      const result = await fetch(target, {
        method, headers: pass, redirect: 'error', cache: 'no-store',
        body: request.body ? await request.arrayBuffer() : undefined,
        signal: AbortSignal.timeout(55000),
      });
      if (!result.headers.get('content-type')?.startsWith('application/json')) {
        return error(502, authRequest
          ? 'The sign-in service is starting up. Wait a moment and try again.'
          : 'The store is temporarily unavailable. Please retry.');
      }
      const out = new Headers(responseHeaders);
      if (result.headers.has('retry-after')) out.set('retry-after', result.headers.get('retry-after'));
      return new Response(result.body, { status: result.status, headers: out });
    } catch {
      return error(503, authRequest
        ? 'We couldn’t reach the sign-in service. Check your connection and try again.'
        : 'Unable to reach the store. Please try again.');
    }
  },
};
