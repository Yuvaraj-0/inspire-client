import { request } from "@/services/api";
import { sessionToken } from "@/lib/sessionToken";
import { bindDevice, endSellerPush, pushPath, savedDevice } from "./device";

export function canPush() {
  return window.isSecureContext && "serviceWorker" in navigator && "Notification" in window &&
    "PushManager" in window && "caches" in window;
}

function keyBytes(value: string) {
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}

export async function connectPush(owner: string, registration: ServiceWorkerRegistration, publicKey: string) {
  const token = sessionToken();
  const previous = savedDevice();
  if (!token || !registration.active || (previous && previous.owner !== owner)) throw new Error();
  const current = () => token === sessionToken() && savedDevice()?.device === previous?.device;
  const key = keyBytes(publicKey);
  const manager = registration.pushManager;
  let subscription = await manager.getSubscription();
  const oldKey = subscription?.options.applicationServerKey;
  if (subscription && (!previous || (oldKey && !key.every((byte, i) => new Uint8Array(oldKey)[i] === byte)))) {
    await subscription.unsubscribe();
    subscription = null;
  }
  if (!current()) throw new Error();
  subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const device = previous || { owner, device: crypto.randomUUID() };
  try {
    if (!current()) throw new Error();
    await request(pushPath, {
      method: "PUT", body: JSON.stringify({ subscription, device: device.device, publicKey }),
    });
    if (!current()) throw new Error();
    await bindDevice(device);
  } catch (error) {
    if (!previous && savedDevice()?.device === device.device) await endSellerPush();
    if (!previous && !savedDevice()) await subscription.unsubscribe().catch(() => {});
    throw error;
  }
}
