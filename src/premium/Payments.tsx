import { useAction, useData } from "./api";
import { simulation } from "./pay";
import { amount } from "@/components/seller/sellerData";
import { Link } from "react-router-dom";
export default function Payments() {
  const q = useData<{
    mode?: string;
    enabled: boolean;
    rows: {
      _id: string;
      amount: number;
      mode: string;
      state: string;
      failedAttempt?: string;
      reference: string;
      order?: string;
      expires: string;
      createdAt: string;
    }[];
  }>("/payments");
  const { busy, send } = useAction();
  if (!q.data) return <p>{q.error?.message || "Loading payments…"}</p>;
  const { mode, enabled, rows } = q.data;
  return (
    <>
      <section className="px-box">
        <h3>
          {mode === "simulation"
            ? simulation
            : mode
              ? "Razorpay test merchant connected"
              : "Connect an approved test merchant to enable online payments."}
        </h3>
        <p>
          Cash on delivery stays available.{" "}
          {mode === "razorpay_test"
            ? "Razorpay Checkout shows eligible payment methods, including UPI when supported."
            : "No live payment methods or settlements."}
        </p>
        <div>
          <button
            className="primary"
            disabled={!mode || busy}
            onClick={() => send("/payments", { online: !enabled }, "PUT")}
          >
            {enabled ? "Disable" : "Enable"} online payments
          </button>
        </div>
      </section>
      <h3>Test transactions</h3>
      {!rows.length && <p>Your first online checkout will appear here.</p>}
      {rows.map((r) => (
        <div className="px-box" key={r._id}>
          <b>
            {r.mode} · {amount(r.amount / 100)} ·{" "}
            {r.state === "pending" && Date.parse(r.expires) < Date.now() ? "Expired" : r.state}
          </b>
          {r.failedAttempt && <p>Failed attempt · {r.failedAttempt}</p>}
          <small>
            {new Date(r.createdAt).toLocaleString()} · {r.reference}
          </small>
          {r.order && <Link to="/dashboard/orders">Order #{r.order}</Link>}
        </div>
      ))}
    </>
  );
}
