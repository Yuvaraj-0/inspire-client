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
  mode: "simulation" | "razorpay_test" | "razorpay",
  returnProof?:string,
) {
  const key = "payment:" + slug + ":" + cart + ":" + quoteId;
  const requestId = sessionStorage.getItem(key) || crypto.randomUUID();
  sessionStorage.setItem(key, requestId);
  const input = { requestId, items, delivery, quoteId, coupon, mode, returnProof };
  const p = await request<Intent | Confirmation>(base(slug) + "/payments", {
    method: "POST",
    body: JSON.stringify(input),
  }).catch((e) => {
    if (e instanceof ApiError && [409, 502].includes(e.status)) sessionStorage.removeItem(key);
    throw e;
  });
  if ("orderId" in p) {
    sessionStorage.removeItem(key);
    return p;
  }
  if (p.mode !== mode) throw Error("Payment method changed. Reload checkout and try again.");
  let result: object = { outcome };
  if (p.mode === "razorpay_test" || p.mode === "razorpay") {
    if (!p.key?.startsWith(p.mode === "razorpay" ? "rzp_live_oauth_" : "rzp_test_"))
      throw Error("This payment method is unavailable. Contact the store.");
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
      // Live Checkout handles retries inside the same modal and provider order.
      if (p.mode === "razorpay_test") checkout.on("payment.failed", () => reject(Error("Test payment failed. Please retry.")));
      checkout.open();
    });
  }
  const r = await request<Confirmation | { state: string }>(
    "/api/public/" + slug + "/confirm-payment/" + p.intent,
    { method: "POST", body: JSON.stringify({ ...result, requestId }) },
  ).catch(error => {
    if (p.mode === "razorpay") throw Error("Payment confirmation is pending. If you were charged, don’t pay again. Contact the store with reference " + p.reference + ".");
    throw error;
  });
  if ("state" in r) {
    if (r.state !== "pending") sessionStorage.removeItem(key);
    throw Error("Simulated payment " + r.state + ". Your cart is saved.");
  }
  sessionStorage.removeItem(key);
  return r;
}
