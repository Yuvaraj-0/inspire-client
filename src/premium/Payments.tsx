import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { sessionToken } from "@/lib/sessionToken";
import RazorpaySetup from "./RazorpaySetup";
import { sellerApp } from "@/lib/sellerApp";
import { request } from "@/services/api";
import { amount } from "@/components/seller/sellerData";
import { useAction, useData } from "./api";

const stateKey = "techvstore:razorpay:state";
export type Approval = "not_started" | "in_progress" | "awaiting_confirmation" | "kyc_pending" | "under_review" |
  "needs_clarification" | "activated" | "suspended" | "rejected";
export type Verification = {
  kyc: "pending" | "under_review" | "needs_clarification" | "approved" | "rejected" | null;
  bank: "not_initiated" | "initiated" | "pending" | "in_progress" | "verified" | "failed" | "rejected" | "needs_clarification" | null;
  updatedAt: string | null;
};
type Partner = {
  mode: "test" | "live"; merchant?: string; reconnect?: boolean; lastOrder: string | null;
  status: Approval; available: boolean; connection?: string; ready: boolean; testAvailable?: boolean;
  confirmedAt?: string | null; autoEnable: boolean; paused: boolean; verification?: Verification;
};
export type PaymentSettings = {
  partner?: Partner | null;
  mode?: "simulation" | "razorpay_test" | "razorpay";
  enabled: boolean;
  rows: {
    _id: string; amount: number; mode: string; state: string; failedAttempt?: string;
    reference: string; order?: string; expires: string; createdAt: string;
  }[];
};

export function PausedRazorpay() {
  const { user } = useAuth();
  const status = useQuery({
    queryKey: ["premium", user?.id, "paused-razorpay"],
    queryFn: () => request<{ linked: boolean }>("/api/seller/razorpay"), gcTime: 0,
  });
  return status.data?.linked ? <DisconnectRazorpay /> : null;
}

export function DisconnectRazorpay({ disabled }: { disabled?: boolean }) {
  const { token } = useAuth();
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  async function disconnect() {
    if (sessionToken() !== token) return setError("Your session changed. Refresh before continuing.");
    setPending(true);
    setError("");
    try {
      await request("/api/seller/razorpay", { method: "DELETE" });
      sessionStorage.removeItem(stateKey);
      await cache.invalidateQueries({ queryKey: ["premium"] });
      await cache.invalidateQueries({ queryKey: ["public-store"] });
      setConfirm(false);
    } catch (e) {
      setError((e as Error).message);
    } finally { setPending(false); }
  }
  if (!confirm) return <button disabled={disabled} onClick={() => setConfirm(true)}>Disconnect Razorpay</button>;
  return <div className="space-y-2">
    <p>Stop online checkout and revoke this store’s access? Your order history stays available.</p>
    <div className="px-row">
      <button disabled={pending || disabled} onClick={disconnect}>{pending ? "Disconnecting…" : "Confirm disconnect"}</button>
      <button disabled={pending} onClick={() => setConfirm(false)}>Cancel</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </div>;
}

export default function Payments() {
  const q = useData<PaymentSettings>("/payments");
  const { user } = useAuth();
  const launching = useRef(false);
  const { busy, send } = useAction();
  const [message, setMessage] = useState("");
  const [connecting, setConnecting] = useState(false);
  const cache = useQueryClient();
  const { refetch } = q;
  const watch = !!q.data?.partner?.merchant || q.data?.partner?.status === "in_progress";
  useEffect(() => {
    if (!watch) return;
    const checkStatus = () => {
      if (document.visibilityState === "visible") void refetch({ cancelRefetch: false });
    };
    const timer = window.setInterval(checkStatus, 30000);
    window.addEventListener("focus", checkStatus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkStatus);
    };
  }, [watch, refetch]);
  useEffect(() => {
    void cache.invalidateQueries({ queryKey: ["seller", user?.id, "guide"] });
    void cache.invalidateQueries({ queryKey: ["public-store"] });
  }, [cache, user?.id, q.data?.enabled, q.data?.partner?.status, q.data?.partner?.reconnect]);
  useEffect(() => {
    const ticket = new URLSearchParams(window.location.hash.slice(1)).get("razorpay");
    if (!ticket) return;
    history.replaceState(history.state, "", location.pathname);
    const state = sessionStorage.getItem(stateKey);
    sessionStorage.removeItem(stateKey);
    if (ticket === "cancelled") return setMessage("Razorpay connection cancelled. No settings changed.");
    if (!state || !/^[a-f0-9]{64}$/.test(ticket)) {
      return setMessage("This connection has expired. Start again in this browser tab.");
    }
    setConnecting(true);
    request("/api/seller/premium/payments/razorpay/finish", {
      method: "POST", body: JSON.stringify({ state, ticket }),
    }).then(async () => {
      await cache.invalidateQueries({ queryKey: ["premium"] });
      await cache.invalidateQueries({ queryKey: ["public-store"] });
      setMessage("Razorpay connected. Check your merchant ID and approval status below.");
    }).catch(error => setMessage(error.message)).finally(() => setConnecting(false));
  }, [cache]);

  async function connect(autoEnable: boolean) {
    if (sellerApp) return sellerApp.browse(sellerApp.site + "/dashboard/payments");
    if (launching.current || !q.data?.partner?.available) return;
    launching.current = true;
    setMessage("");
    const next = await send<{ url: string }>("/payments/razorpay/start", { autoEnable, mode: q.data.partner.mode }, "POST", "");
    if (!next) { launching.current = false; return; }
    try {
      const url = new URL(next.url);
      const state = url.searchParams.get("state");
      if (url.origin !== "https://auth.razorpay.com" || url.pathname !== "/authorize" || !state) throw Error();
      sessionStorage.setItem(stateKey, state);
      window.location.assign(url.href);
    } catch { launching.current = false; setMessage("Could not start Razorpay. Allow site storage and try again."); }
  }
  if (connecting) return <p role="status">Verifying your Razorpay account…</p>;
  if (q.isError) return <div className="px-box" role="alert">
    <p>{q.error.message || "Could not load payment settings."}</p>
    <div><button onClick={() => q.refetch()} disabled={q.isFetching}>Retry loading payments</button></div>
  </div>;
  if (!q.data) return <p role="status">Loading payments…</p>;
  const { mode, enabled, rows, partner } = q.data;
  const connected = !!partner?.merchant;
  const live = mode === "razorpay";
  const testOption = connected && partner.mode === "test" && mode === "razorpay_test" && partner.testAvailable;
  const stop = enabled || (connected && partner.autoEnable);
  const update = (online: boolean, testOnly = false) => send("/payments", {
    online, ...(connected && { merchant: partner.merchant, mode, connection: partner.connection }),
    ...(testOnly && { testOnly: true }),
  }, "PUT", testOnly ? "Test checkout enabled. No money moves." : "Saved");
  const toggle = mode && !partner?.reconnect && <>
    {testOption && !enabled && <button className="primary" disabled={busy || q.isFetching}
      onClick={() => update(true, true)}>{busy ? "Checking access…" : "Enable test checkout"}</button>}
    {(!connected || stop || partner.ready) && (
      <button className="primary" disabled={busy || q.isFetching} onClick={() => update(!stop)}>
        {connected && stop && !enabled ? "Pause automatic activation" :
          (enabled ? connected ? "Pause" : "Disable" : connected && partner.paused ? "Resume" : "Enable") +
          (mode === "simulation" ? " simulation" : live ? " live online payments" : testOption ? " test checkout" : " online payments")}
      </button>
    )}
  </>;
  return (
    <>
      {message && <div role="status" className="px-box">{message}</div>}
      <RazorpaySetup settings={q.data} busy={busy} refreshing={q.isFetching}
        refresh={() => { void q.refetch(); }} connect={connect}
        disconnect={<DisconnectRazorpay disabled={busy}/>} toggle={toggle}/>
      <h3>Transactions</h3>
      {!rows.length && <p>Your first online checkout will appear here.</p>}
      {rows.map((r) => (
        <div className="px-box" key={r._id}>
          <b>
            {r.mode === "razorpay" ? "Razorpay · Live" : r.mode === "simulation" ? "Simulation" : "Razorpay · Test"} · {amount(r.amount / 100)} ·{" "}
            {r.state === "pending" && Date.parse(r.expires) < Date.now() ? "Expired" : r.state}
          </b>
          {r.failedAttempt && <p>Failed attempt · {r.failedAttempt}</p>}
          <small>{new Date(r.createdAt).toLocaleString()} · {r.reference}</small>
          {r.order && <Link to={"/dashboard/orders?order=" + r.order}>Order #{r.order}</Link>}
        </div>
      ))}
    </>
  );
}
