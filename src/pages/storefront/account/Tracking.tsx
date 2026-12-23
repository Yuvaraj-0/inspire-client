import { useState } from "react";
import {
  Check,
  CircleCheckBig,
  ClipboardCheck,
  ExternalLink,
  Package,
  RefreshCw,
  Truck,
  MapPin,
  XCircle,
} from "lucide-react";
import { date, type Purchase, type Status } from "./data";

const stages = [
  ["pending", "Order placed", ClipboardCheck],
  ["processing", "Processing", Package],
  ["shipped", "Shipped", Truck],
  ["out_for_delivery", "Out for delivery", MapPin],
  ["delivered", "Delivered", CircleCheckBig],
] as const;
const messages: Record<Status, string> = {
  pending: "Your order has been received",
  paid: "Payment received",
  processing: "Your order is being prepared",
  shipped: "Your order is on its way",
  out_for_delivery: "Out for delivery",
  delivered: "Your order was delivered",
  cancelled: "This order was cancelled",
};
function safe(value?: string) {
  if (!value || !/^https:\/\//i.test(value)) return false;
  try {
    const u = new URL(value);
    return !u.username && !u.password && !u.port && u.hostname.includes(".");
  } catch {
    return false;
  }
}

export function Tracking({
  order,
  refresh,
  busy,
  failed,
}: {
  order: Pick<Purchase, "status" | "shipping" | "history" | "createdAt" | "updatedAt">;
  refresh: () => void;
  busy: boolean;
  failed: boolean;
}) {
  const { status, shipping: s, history = [] } = order;
  const [copyStatus, setCopyStatus] = useState("");
  const company = s?.courierName?.toLowerCase().replace(/[ .-]/g, "");
  const carrier = company === "indiapost" || company === "speedpost" ? "https://www.indiapost.gov.in/" :
    company === "dtdc" ? "https://www.dtdc.com/in/" : undefined;
  const trackUrl = safe(s?.trackingUrl) ? s?.trackingUrl : carrier;
  const canceled = status === "cancelled";
  const terminal = canceled || status === "delivered";
  const index = stages.findIndex(([step]) => step === (status === "paid" ? "pending" : status));
  const Icon = canceled ? XCircle : stages[index]?.[2] || Package;
  const hasShipping =
    s &&
    [s.trackingNumber, s.courierName, s.customerNote, s.trackingUrl, s.estimatedDeliveryDate].some(Boolean);
  return (
    <>
      <section className="ca-panel ca-track">
        <div className="ca-row">
          <div>
            <h2>{messages[status]}</h2>
            {!terminal && s?.estimatedDeliveryDate && (
              <p>Expected delivery · {date(s.estimatedDeliveryDate + "T12:00:00")}</p>
            )}
            <p>Last updated {date(order.updatedAt || order.createdAt, true)}</p>
          </div>
          <div className={"ca-orbit" + (terminal ? "" : " moving")}>
            <Icon size={34} />
          </div>
        </div>
        {!canceled && (
          <ol className="ca-route">
            {stages.map(([key, label, Symbol], i) => {
              const stamp =
                history.find((e) => e.status === key)?.changedAt || (i === 0 ? order.createdAt : undefined);
              const past = i < index;
              return (
                <li
                  key={key}
                  aria-current={index === i ? "step" : undefined}
                  className={stamp && past ? "done" : ""}
                >
                  <span>{stamp && past ? <Check /> : <Symbol />}</span>
                  <div>
                    <b>{label}</b>
                    <small>
                      {stamp
                        ? date(stamp, true)
                        : past || i === index
                          ? "Time unavailable"
                          : "Awaiting update"}
                    </small>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div className="ca-row">
          <p>{terminal ? "Final status" : "Updates automatically while open"}</p>
          <button className="ca-btn" onClick={refresh} disabled={busy}>
            <RefreshCw className={busy ? "animate-spin" : ""} />
            Refresh tracking
          </button>
        </div>
        {failed && <p role="alert">Could not refresh. Showing the last available update.</p>}
      </section>
      {hasShipping && (
        <section className="ca-panel">
          <h2>Shipment details</h2>
          <p>{s.courierName}</p>
          {s.trackingNumber && (
            <p>
              Tracking number · <b>{s.trackingNumber}</b>{" "}
              <button className="ca-link" onClick={async () => {
                try { await navigator.clipboard.writeText(s.trackingNumber!); setCopyStatus("Copied"); }
                catch { setCopyStatus("Select and copy the number above."); }
              }}>Copy number</button> <span role="status">{copyStatus}</span>
            </p>
          )}
          {s.customerNote && <p>{s.customerNote}</p>}
          {!canceled && !s.trackingUrl && carrier && <p>Enter your tracking number on the courier website.</p>}
          {!canceled && trackUrl && (
            <a className="ca-btn mt-3" href={trackUrl} rel="noopener noreferrer" target="_blank">
              Track with courier <ExternalLink />
            </a>
          )}
        </section>
      )}
      <section className="ca-panel">
        <h2>Tracking history</h2>
        {!history.length && <p>Earlier tracking events are unavailable.</p>}
        {history
          .slice()
          .reverse()
          .map((event, i) => (
            <div className="ca-row ca-event" key={i}>
              <b>{messages[event.status]}</b>
              <p>{date(event.changedAt, true)}</p>
            </div>
          ))}
      </section>
    </>
  );
}
