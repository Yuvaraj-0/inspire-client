import { apiEndpoint } from "@/lib/apiEndpoint";
import { sessionToken } from "@/lib/sessionToken";

export const pushPath = "/api/seller/mobile/push";
const storageKey = "techvstore:seller-push";
const cacheName = "seller-alerts-v1";
const cachePath = "/seller-alert-device";
export type Device = { owner: string; device: string };

export function savedDevice(): Device | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (value?.device && value.owner) return value;
  } catch { /* Browser storage is unavailable. */ }
}

// Called synchronously before AuthContext clears or replaces the bearer token.
// Remove the local binding even when the server cannot be reached at sign-out.
export async function endSellerPush() {
  const previous = savedDevice();
  if (!previous) return;
  localStorage.removeItem(storageKey);
  const token = sessionToken();
  if (token) {
    void fetch(apiEndpoint(pushPath), {
      method: "DELETE", keepalive: true, redirect: "error",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ device: previous.device }),
    }).catch(() => {});
  }
  if ("caches" in window) await caches.delete(cacheName).catch(() => {});
  try {
    const registration = await navigator.serviceWorker.getRegistration("/dashboard");
    if (!registration || registration.scope !== location.origin + "/dashboard" || savedDevice()) return;
    const visible = await registration.getNotifications?.().catch(() => []) ?? [];
    visible.forEach(item => item.close());
    const subscription = await registration.pushManager.getSubscription();
    if (subscription && !savedDevice()) await subscription.unsubscribe();
  } catch { /* A deleted binding also prevents late deliveries on shared phones. */ }
}

export async function bindDevice(device: Device) {
  localStorage.setItem(storageKey, JSON.stringify(device));
  const cache = await caches.open(cacheName);
  await cache.put(cachePath, new Response(device.device));
  if (savedDevice()?.device !== device.device) await cache.delete(cachePath);
}
