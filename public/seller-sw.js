// This worker never caches seller pages, credentials, orders, or API responses.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !/^\/dashboard(?:\/|$)/.test(url.pathname)) return;
  event.respondWith(fetch(request, { cache: "no-store" }).catch(() => new Response(
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>TechVStore Seller</title>' +
    '<main style="font:1rem system-ui;max-width:25rem;margin:20vh auto;padding:2rem;color:#062f2b">' +
    '<h1>You’re offline</h1><p>Reconnect to see your latest orders and store details.</p>' +
    '<a href="" style="display:inline-block;padding:14px 24px;background:#062f2b;color:white;border-radius:12px">Try again</a></main>',
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  )));
});

const orderId = /^[a-f0-9]{24}$/;
async function notify(data) {
  if (!data || typeof data.order !== "string" || !orderId.test(data.order) || typeof data.device !== "string") return;
  // Only a random installation ID is stored locally. A queued push from a
  // previous account must never be shown on a shared phone.
  const active = await caches.match("/seller-alert-device", { cacheName: "seller-alerts-v1" });
  if (!active || await active.text() !== data.device) return;
  await self.registration.showNotification(data.test ? "New test order" : "New order", {
    body: "Open TechVStore Seller to see the order.",
    tag: "seller-order-" + data.order,
    icon: "/seller-192.png",
    data: { order: data.order, device: data.device },
  });
}

self.addEventListener("push", event => {
  let data;
  try { data = event.data?.json(); } catch { return; }
  event.waitUntil(notify(data));
});

async function openOrder({ order, device } = {}) {
  const active = await caches.match("/seller-alert-device", { cacheName: "seller-alerts-v1" });
  if (!active || await active.text() !== device || typeof order !== "string" || !orderId.test(order)) return;
  const url = new URL("/dashboard/orders?order=" + order, self.location.origin).href;
  const windows = await self.clients.matchAll({ type: "window" });
  const exact = windows.find(tab => tab.url === url);
  if (exact) return exact.focus();
  // Leave any draft editor in the existing window untouched.
  return self.clients.openWindow(url);
}
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(openOrder(event.notification.data));
});
