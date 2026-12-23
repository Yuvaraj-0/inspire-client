import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
const { getRazorpay } = await import(pathToFileURL(resolve("routes/checkout.js")));
const rp = getRazorpay();
let entity;
const testPlans = new Map();
rp.plans.create = async body => {
  const plan = { ...body, id: "plan_test_" + (testPlans.size + 1) };
  testPlans.set(plan.id, plan);
  return plan;
};
rp.plans.all = async () => ({ items: [...testPlans.values()] });
rp.plans.fetch = async (id) => testPlans.get(id) || ({ id, period: "monthly", interval: 1, item: { amount: 29900, currency: "INR" } });
rp.subscriptions.create = async (opts) => entity = { ...opts, id: "sub_fixture", status: "created", current_end: null };
rp.subscriptions.fetch = async () => ({ ...entity, ...JSON.parse(readFileSync(process.env.FIXTURE_STATE, "utf8")) });
rp.subscriptions.all = async () => ({ items: entity ? [entity] : [] });

if (process.env.RAZORPAY_PARTNER_MODE === "test") {
  globalThis.fetch = async (url, options) => {
    if (url === "https://auth.razorpay.com/token" && JSON.parse(options.body).code === "approved")
      return Response.json({ public_token: "rzp_test_oauth_fixture", token_type: "Bearer", expires_in: 7862400,
        access_token: "fixture-access", refresh_token: "fixture-refresh", razorpay_account_id: "acc_Fixture" });
    if (url === "https://auth.razorpay.com/revoke") return Response.json({ message: "Token Revoked" });
    if (options.headers.Authorization === "Bearer fixture-access") {
      if (url === "https://api.razorpay.com/v1/orders") return Response.json({ id: "order_Fixture" });
      if (url === "https://api.razorpay.com/v1/payments/pay_Fixture")
        return Response.json({ id: "pay_Fixture", order_id: "order_Fixture", amount: 79900, currency: "INR", status: "captured" });
    }
    throw Error("External request blocked");
  };
}
