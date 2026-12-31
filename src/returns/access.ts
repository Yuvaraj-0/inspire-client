import { request } from "@/services/api";
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (value: string) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
const storage = (store: string, id: string) => "private-return:" + store + ":" + id;
export async function privateCheckout(store: string, cart: string) {
  const key = storage(store, "cart-" + cart);
  try {
    const secret = sessionStorage.getItem(key) || random();
    sessionStorage.setItem(key, secret);
    return {
      proof: await digest(secret),
      save(id: string) {
        try {
          const target = storage(store, id);
          if (!localStorage.getItem(target)) localStorage.setItem(target, secret);
          sessionStorage.removeItem(key);
        } catch {
          /* Restricted storage still allows seller-assisted returns. */
        }
      },
    };
  } catch {
    return undefined;
  }
}
export async function unlock(store: string, id: string, path: string) {
  const key = storage(store, id);
  const secret = localStorage.getItem(key);
  if (!secret)
    throw Error("Use the browser you ordered from, or ask the seller to verify your purchase and open a request.");
  // Recover a rotation if the server committed it but the browser lost the response.
  const pending = localStorage.getItem(key + ":pending");
  const next = random(),
    proof = await digest(next);
  const exchange = (value: string) =>
    request<{ session: string }>(path + "/access", {
      method: "POST",
      body: JSON.stringify({ secret: value, next: proof }),
    });
  localStorage.setItem(key + ":pending", next);
  const result = await exchange(secret).catch(async (error) => {
    if (pending && error.status === 404) return exchange(pending);
    throw error;
  });
  localStorage.setItem(key, next);
  localStorage.removeItem(key + ":pending");
  return result.session;
}
export async function revoke(store: string, id: string, path: string, session: string) {
  await request(path + "/revoke", { method: "POST", headers: { Authorization: "Return " + session } });
  localStorage.removeItem(storage(store, id));
  localStorage.removeItem(storage(store, id) + ":pending");
}
