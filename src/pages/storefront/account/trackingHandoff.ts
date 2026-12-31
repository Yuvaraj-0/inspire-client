// Only the store and order path travel through password, signup or Google login.
// The tracking key stays in the checkout tab and is removed after a successful save.
const slot = "guest-tracking-handoff";
const valid = /^[a-f0-9]{48}$/;
export function rememberTracking(store: string, id: string, key: string) {
  if (!valid.test(key)) return false;
  try {
    sessionStorage.setItem(slot, JSON.stringify({store, id, key, expires: Date.now() + 20 * 60_000}));
    return true;
  } catch {
    return false;
  }
}

export function pendingTracking(store: string, id: string): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(slot) || "null");
    if (saved?.expires <= Date.now()) sessionStorage.removeItem(slot);
    else if (saved?.store === store && saved.id === id && typeof saved.key === "string" && valid.test(saved.key))
      return saved.key;
  } catch { /* A blocked session must never prevent normal order tracking. */ }
  return null;
}

export function clearTracking(store: string, id: string) {
  if (pendingTracking(store, id)) {
    try { sessionStorage.removeItem(slot); } catch { /* The handoff also expires. */ }
  }
}
