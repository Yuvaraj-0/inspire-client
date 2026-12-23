import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { pay } from "@/premium/pay";
import { request, type OrderDelivery } from "@/services/api";

vi.mock("@/services/api", () => ({ request: vi.fn(), ApiError: Error }));
const api = vi.mocked(request);
const launch = vi.fn();
const intent = {
  mode: "razorpay", key: "rzp_live_oauth_example", intent: "intent1", amount: 55000, reference: "order_A",
};
const receipt = { orderId: "saved", paymentMethod: "razorpay" };
const purchase = (mode: "razorpay" | "razorpay_test" = "razorpay") =>
  pay("owner", "cart", {} as OrderDelivery, [], "quote", "", "successful", mode);
beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    setItem: (key: string, value: string) => values.set(key, value),
    getItem: (key: string) => values.get(key),
    removeItem: (key: string) => values.delete(key),
  });
  vi.stubGlobal("Razorpay", class {
    constructor(private options: { handler: (payment: object) => void }) {}
    open() {
      launch(this.options);
      this.options.handler({ razorpay_payment_id: "pay_A", razorpay_signature: "fixture" });
    }
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("does not open a live payment window after a test selection or a mode mismatch", async () => {
  api.mockResolvedValueOnce(intent).mockResolvedValueOnce({ ...intent, key: "rzp_test_oauth_example" });
  await expect(purchase("razorpay_test")).rejects.toThrow("Payment method changed");
  await expect(purchase()).rejects.toThrow("unavailable");
  expect(launch).not.toHaveBeenCalled();
});

it("uses the merchant public key and confirms only the provider result against the original intent", async () => {
  api.mockResolvedValueOnce(intent).mockResolvedValueOnce(receipt);
  await expect(purchase()).resolves.toEqual(receipt);
  expect(launch).toHaveBeenCalledWith(expect.objectContaining({
    key: intent.key, order_id: intent.reference, amount: 55000, currency: "INR",
  }));
  const [url, options] = api.mock.calls[1];
  expect(url).toBe("/api/public/owner/confirm-payment/intent1");
  expect(JSON.parse(String(options.body))).toEqual({
    requestId: JSON.parse(String(api.mock.calls[0][1].body)).requestId, payment: "pay_A", signature: "fixture",
  });
});

it("retains the same checkout request when a webhook finishes before the buyer retries", async () => {
  api.mockResolvedValueOnce(intent).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(receipt);
  await expect(purchase()).rejects.toThrow("don’t pay again");
  await expect(purchase()).resolves.toEqual(receipt);
  expect(launch).toHaveBeenCalledOnce();
  expect(api.mock.calls[0][1].body).toEqual(api.mock.calls[2][1].body);
});
