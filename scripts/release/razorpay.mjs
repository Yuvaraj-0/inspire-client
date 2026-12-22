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
