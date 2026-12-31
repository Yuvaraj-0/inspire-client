export const reasons = {
  standard: "Change of mind or size",
  damaged: "Damaged",
  defective: "Defective",
  wrong: "Wrong item",
  missing: "Missing item",
};
export type Reason = Exclude<keyof typeof reasons, "standard"> | "size" | "mind" | "other";
export type Shipping = { payer: "seller" | "customer" | "deduction"; fee: number };
export type Windows = { returns: number; exchanges: number };
export type Policy = Windows & {
  configured: boolean;
  minimum: number;
  maximum: number;
  condition: string;
  packaging: string;
  address: string;
  instructions: string;
  contact: string;
  shipping: Record<keyof typeof reasons, Shipping>;
};
export type Rule = {
  mode: "inherit" | "both" | "returns" | "exchanges" | "final";
  returns?: number;
  exchanges?: number;
};
export function effective(policy?: Policy, rule?: Rule): Windows {
  const days = (k: keyof Windows) =>
    !policy?.configured || ![k, "inherit", "both"].includes(rule?.mode || "inherit")
      ? 0
      : (rule?.[k] ?? policy[k]);
  return { returns: days("returns"), exchanges: days("exchanges") };
}
export const windowLabel = (w: Windows) =>
  [
    w.returns && "Returns within " + w.returns + " days",
    w.exchanges && "Exchanges within " + w.exchanges + " days",
  ]
    .filter(Boolean)
    .join(" · ") || "No standard returns or exchanges";
export const timing = (p: Policy) =>
  p.minimum +
  "–" +
  p.maximum +
  " business days after inspection or returnless approval. Bank processing may take longer.";
export function charge(s?: Shipping, swap = false) {
  return s?.payer === "customer"
    ? "You arrange and pay for shipping"
    : s?.payer === "deduction" && !swap
      ? "Seller arranges shipping. ₹" + s.fee + " deducted once per returned request"
      : "Seller pays for shipping";
}
export const statuses: Record<string, string> = {
  requested: "Pending review",
  info: "More information needed",
  offer: "Refund offered",
  approved: "Awaiting return",
  transit: "Return in transit",
  replacement: "Replacement reserved",
  dispatched: "Replacement sent",
  exchanged: "Exchange delivered",
  refund: "Refund pending",
  partial: "Partially refunded",
  failed: "Refund failed",
  waiting: "Awaiting confirmation",
  refunded: "Refund recorded",
  resolved: "Resolved · no balance due",
  withdrawn: "Withdrawn",
  rejected: "Rejected",
  cancelled: "Cancelled",
};
