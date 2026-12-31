import { Field } from "@/components/seller/fields/Field";
import { getSellerWebsite } from "@/services/api";
import { useSellerData } from "@/components/seller/sellerData";
import { effective, windowLabel, reasons, type Policy, type Rule, type Shipping } from "./terms";
import "./returns.css";

const help = (key: string, title: string, example: string, target = key) => ({
  id: "returns." + key,
  title,
  help: "Shown in your published return policy. Review this before publishing. Changes apply to future purchases.",
  example,
  selector: '[data-return="' + target + '"]',
  page: "return-policy" as const,
});
export function ReturnSettings({ policy: p, onChange }: { policy: Policy; onChange: (p: Policy) => void }) {
  function set(patch: Partial<Policy>) {
    onChange({ ...p, ...patch });
  }
  return (
    <div className="rt-fields">
      <Field
        guide={help("configured", "Returns & exchanges", "Enable this after reviewing your existing text.")}
        className="!flex items-center"
      >
        <input type="checkbox" checked={p.configured} onChange={(e) => set({ configured: e.target.checked })} />
        Configure returns & exchanges
      </Field>
      <small>
        Review the written policy for conflicts. Text alone does not set deadlines. Buyers can always report
        problems.
      </small>
      {p.configured && (
        <>
          {(["returns", "exchanges"] as const).map((k) => (
            <div key={k}>
              <Field guide={help(k, "Standard " + k, "Enter 14 for two weeks from delivery.")}>
                Standard {k} · days from delivery
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={p[k] || ""}
                  placeholder="Off"
                  onChange={(e) => set({ [k]: Number(e.target.value) })}
                />
              </Field>
              <div className="rt-presets">
                {[0, 7, 14, 30].map((n) => (
                  <button
                    key={n}
                    aria-label={n ? n + " days for " + k : "Disable " + k}
                    type="button"
                    aria-pressed={p[k] === n}
                    onClick={() => set({ [k]: n })}
                  >
                    {n ? n + " days" : "Off"}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <strong>Refund estimate after inspection or returnless approval</strong>
          <div className="rt-grid">
            {(["minimum", "maximum"] as const).map((k) => (
              <Field
                key={k}
                guide={help(k, k + " business days", "3 to 5 business days, excluding weekends.", "timing")}
              >
                {k === "minimum" ? "Min" : "Max"} business days
                <input
                  value={p[k]}
                  min={0}
                  max={365}
                  type="number"
                  onChange={(e) => set({ [k]: Number(e.target.value) })}
                />
              </Field>
            ))}
          </div>
          {p.minimum > p.maximum && <p role="alert">Maximum must be at least the minimum.</p>}
          <strong>Return shipping</strong>
          <small>
            A fixed deduction applies once per request, only when items are sent back for a refund. No fee for
            missing items or exchanges.
          </small>
          {(Object.keys(reasons) as (keyof typeof reasons)[])
            .filter((k) => k !== "missing")
            .map((k) => {
              const rule = p.shipping[k];
              const change = (r: Shipping) => set({ shipping: { ...p.shipping, [k]: r } });
              return (
                <div key={k}>
                  <Field guide={help(k, reasons[k], "Choose who arranges and pays for the shipment.")}>
                    {reasons[k]}
                    <select
                      value={rule.payer}
                      onChange={(e) => change({ payer: e.target.value as Shipping["payer"], fee: 0 })}
                    >
                      <option value="seller">Seller arranges and pays</option>
                      <option value="customer">Buyer arranges and pays</option>
                      <option value="deduction">Seller arranges · fixed deduction</option>
                    </select>
                  </Field>
                  {rule.payer === "deduction" && (
                    <Field guide={help(k + "Fee", "Fixed deduction", "₹50 per return request", k)}>
                      Deduction (₹)
                      <input
                        type="number"
                        min={0.01}
                        step="0.01"
                        max={100000}
                        value={rule.fee || ""}
                        placeholder="Enter fee"
                        onChange={(e) => change({ ...rule, fee: Number(e.target.value) })}
                      />
                    </Field>
                  )}
                </div>
              );
            })}
          {(
            [
              ["condition", "Item condition", "Unworn with tags attached"],
              ["packaging", "Packaging", "Use a sturdy box and include accessories"],
              ["instructions", "How to return", "Wait for approval before sending your parcel"],
              ["address", "Public return address", "Only enter an address intended for public returns"],
              ["contact", "Contact instructions", "Open your order to send a request"],
            ] as const
          ).map(([k, title, example]) => (
            <Field key={k} guide={help(k, title, example)}>
              {title}
              <textarea
                rows={2}
                value={p[k]}
                maxLength={600}
                placeholder={example}
                onChange={(e) => set({ [k]: e.target.value })}
              />
            </Field>
          ))}
        </>
      )}
    </div>
  );
}
export function ProductReturns({ rule, set }: { rule: Rule; set: (r: Rule) => void }) {
  const query = useSellerData("website", getSellerWebsite);
  const policy = query.data?.publishedReturns;
  return (
    <details className="rt-fields">
      <summary>Returns & exchanges · {rule.mode === "inherit" ? "Store policy" : "Custom"}</summary>
      <label>
        Product eligibility
        <select value={rule.mode} onChange={(e) => set({ mode: e.target.value as Rule["mode"] })}>
          <option value="inherit">Use store policy</option>
          <option value="both">Returns and exchanges</option>
          <option value="returns">Returns only</option>
          <option value="exchanges">Exchanges only</option>
          <option value="final">No change-of-mind returns or exchanges</option>
        </select>
      </label>
      {(["returns", "exchanges"] as const).map(
        (k) =>
          [k, "both"].includes(rule.mode) && (
            <label key={k}>
              Custom {k} window (days)
              <input
                type="number"
                min={1}
                max={365}
                value={rule[k] || ""}
                placeholder="Use published window"
                onChange={(e) => set({ ...rule, [k]: e.target.value ? Number(e.target.value) : undefined })}
              />
            </label>
          ),
      )}
      <p>
        Blank windows inherit the store setting. Enter days to enable a product exception. Problem reports always
        remain available.
      </p>
      <strong>
        {query.isError
          ? "Could not check published policy"
          : !query.data
            ? "Checking policy…"
            : policy
              ? windowLabel(effective(policy, rule))
              : "Set up and publish Returns under Website → Policies first."}
      </strong>
    </details>
  );
}
