import { Link } from "react-router-dom";
import type { PublicWebsite } from "@/services/api";
import "./returns.css";

import { charge, effective, reasons, timing, windowLabel, type Policy, type Rule, type Windows } from "./terms";
export function PolicyDetails({ policy: p }: { policy?: Policy }) {
  if (!p?.configured) return null;
  return (
    <div className="rt-summary">
      <strong data-return="configured">Returns & exchanges</strong>
      <div data-return="returns">
        {p.returns ? "Returns within " + p.returns + " days" : "No standard returns"}
      </div>
      <div data-return="exchanges">
        {p.exchanges ? "Exchanges within " + p.exchanges + " days" : "No standard exchanges"}
      </div>
      <p>
        Windows start at delivery and end at the close of the final day in India. Check each item for exceptions.
        You can always report a problem.
      </p>
      <p data-return="timing">Refund processing takes {timing(p)}</p>
      {Object.entries(reasons).map(([k, title]) => (
        <div key={k} data-return={k}>
          <b>{title}</b> · {k === "missing" ? "No shipment needed" : charge(p.shipping[k])}
        </div>
      ))}
      <small>Shipping deductions apply only to refunds that require shipping. Exchanges have no deduction.</small>
      {(["condition", "packaging", "instructions", "address", "contact"] as const).map(
        (k) =>
          p[k] && (
            <p data-return={k} key={k}>
              <b>{k === "address" ? "Return address" : k[0].toUpperCase() + k.slice(1)}</b> · {p[k]}
            </p>
          ),
      )}
    </div>
  );
}
export function ItemPolicy({
  website,
  rule,
  root,
  windows,
}: {
  website: PublicWebsite;
  rule?: Rule;
  root: string;
  windows?: Windows;
}) {
  const p = website.returns;
  const page = website.policies?.returnPolicy;
  return (
    <details className="rt-policy">
      <summary>
        {windows || p?.configured ? windowLabel(windows || effective(p, rule)) : "Returns & issue reporting"}
      </summary>
      {p?.configured && (
        <>
          <p>From delivery · {charge(p.shipping.standard)} for standard refunds.</p>
          <p>Refund estimate · {timing(p)}</p>
        </>
      )}
      <p>
        Report damaged, defective, incorrect or missing items from order details, even after the window closes.
      </p>
      {page?.enabled && page.content && (
        <Link className="underline" to={root + "/return-policy"}>
          Read the full return policy
        </Link>
      )}
    </details>
  );
}
