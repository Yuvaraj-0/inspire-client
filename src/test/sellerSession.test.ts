import { afterEach, expect, it, vi } from "vitest";
import { request } from "@/services/api";

const rejected = () => Response.json({ error: "Session rejected" }, { status: 401 });
const expired = vi.fn();

afterEach(() => {
  window.removeEventListener("seller-session-expired", expired);
  vi.unstubAllGlobals();
  expired.mockClear();
});

it("ignores a delayed rejection after a new login", async () => {
  let session = "older-test-session";
  vi.stubGlobal("localStorage", { getItem: () => session });
  vi.stubGlobal("fetch", async () => rejected());
  window.addEventListener("seller-session-expired", expired);
  const pending = request("/api/seller/products");
  session = "newer-test-session";
  await expect(pending).rejects.toMatchObject({ status: 401 });
  expect(expired).not.toHaveBeenCalled();
});

it.each([
  ["/api/seller/products", 1],
  ["/api/seller/premium/analytics", 1],
  ["/api/billing/me", 1],
  ["/api/store/me", 1],
  ["/api/public/shop/premium/coupons", 0],
  ["/orders/my-orders", 0],
])("handles a 401 on %s in the correct session", async (path, expected) => {
  vi.stubGlobal("localStorage", { getItem: () => "test-session" });
  vi.stubGlobal("fetch", async () => rejected());
  window.addEventListener("seller-session-expired", expired);
  await expect(request(path)).rejects.toMatchObject({ status: 401 });
  expect(expired).toHaveBeenCalledTimes(expected);
});
