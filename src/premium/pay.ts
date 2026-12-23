import { loadCheckout } from "@/lib/checkoutSdk";
import { ApiError, request, type Confirmation, type OrderDelivery, type StoreLine } from "@/services/api";
import { base } from "./api";
type Intent = { mode: string; reference: string; intent: string; amount: number; key?: string };
export const simulation = "Development payment simulation — No money will be charged.";
export async function pay(
  slug: string,
  cart: string,
  delivery: OrderDelivery,
  items: StoreLine[],
  quoteId: string,
  coupon: string,
  outcome: string,
) {
  const key = "payment:" + slug + ":" + cart + ":" + quoteId;
  const requestId = sessionStorage.getItem(key) || crypto.randomUUID();
  sessionStorage.setItem(key, requestId);
  const input = { requestId, items, delivery, quoteId, coupon };
  const p = await request<Intent | Confirmation>(base(slug) + "/payments", {
    method: "POST",
    body: JSON.stringify(input),
  }).catch((e) => {
    if (e instanceof ApiError && [409, 502].includes(e.status)) sessionStorage.removeItem(key);
    throw e;
  });
  if ("orderId" in p) return p;
  let result: object = { outcome };
  if (p.mode === "razorpay_test") {
    await loadCheckout();
    result = await new Promise((resolve, reject) => {
      const checkout = new window.Razorpay({
        key: p.key,
        order_id: p.reference,
        amount: p.amount,
        currency: "INR",
        handler: (data: { razorpay_payment_id: string; razorpay_signature: string }) =>
          resolve({ payment: data.razorpay_payment_id, signature: data.razorpay_signature }),
        modal: { ondismiss: () => reject(Error("Checkout closed. Retry when ready.")) },
      });
      checkout.on("payment.failed", () => reject(Error("Test payment failed. Please retry.")));
      checkout.open();
    });
  }
  const r = await request<Confirmation | { state: string }>(
    "/api/public/" + slug + "/confirm-payment/" + p.intent,
    { method: "POST", body: JSON.stringify({ ...result, requestId }) },
  );
  if ("state" in r) {
    if (r.state !== "pending") sessionStorage.removeItem(key);
    throw Error("Simulated payment " + r.state + ". Your cart is saved.");
  }
  sessionStorage.removeItem(key);
  return r;
}
