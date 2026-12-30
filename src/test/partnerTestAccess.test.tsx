import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Payments, { type PaymentSettings } from "@/premium/Payments";

const send = vi.fn();
const data: PaymentSettings = {
  mode: "razorpay_test", enabled: false, rows: [],
  partner: { mode: "test", status: "awaiting_confirmation", testAvailable: true, available: true,
    merchant: "acc_Test", connection: "test-grant", ready: false, autoEnable: false, paused: false, lastOrder: null },
};
vi.mock("@/premium/api", () => ({
  useData: () => ({ data }), useAction: () => ({ send, busy: false }),
}));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: { id: "owner" } }) }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@/components/seller/guide/topics", () => ({ useGuide: () => ({}) }));
vi.mock("@/components/seller/guide/Guide", () => ({ PaymentExamples: () => null, Media: () => null }));
vi.mock("react-router-dom", async original => ({
  ...await original<typeof import("react-router-dom")>(), useOutletContext: () => ({ store: { name: "Example" } }),
}));
afterEach(cleanup);
it("offers explicit test consent without claiming activation and hides the fallback for live checkout", () => {
  const page = () => <MemoryRouter><Payments/></MemoryRouter>;
  const view = render(page());
  expect(screen.getAllByText("Awaiting confirmation").length).toBeGreaterThan(0);
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Enable test checkout" }));
  expect(send).toHaveBeenCalledWith("/payments", {
    online: true, merchant: "acc_Test", mode: "razorpay_test", connection: "test-grant", testOnly: true,
  }, "PUT", expect.any(String));
  data.enabled = true;
  view.rerender(page());
  expect(screen.getByText("Test only")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Pause test checkout" }));
  expect(send).toHaveBeenLastCalledWith("/payments", {
    online: false, merchant: "acc_Test", mode: "razorpay_test", connection: "test-grant",
  }, "PUT", "Saved");
  data.enabled = false;
  data.mode = "razorpay";
  data.partner!.mode = "live";
  view.rerender(page());
  expect(screen.queryByRole("button", { name: /Enable/ })).toBeNull();
});
