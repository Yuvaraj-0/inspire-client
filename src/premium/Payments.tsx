import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { sessionToken } from "@/lib/sessionToken";
import { CreditCard, ExternalLink, ShieldCheck } from "lucide-react";
import { request } from "@/services/api";
import { amount } from "@/components/seller/sellerData";
import { useAction, useData } from "./api";
import { simulation } from "./pay";

const stateKey = "techvstore:razorpay:state";
type Partner = { mode: "test" | "live"; merchant?: string; reconnect?: boolean };
type PaymentSettings = {
  partner?: Partner | null;
  mode?: string;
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
  const { busy, send } = useAction();
  const [message, setMessage] = useState("");
  const [connecting, setConnecting] = useState(false);
  const cache = useQueryClient();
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
      setMessage("Razorpay connected. Check the account below before enabling checkout.");
    }).catch(error => setMessage(error.message)).finally(() => setConnecting(false));
  }, [cache]);

  async function connect() {
    setMessage("");
    const next = await send<{ url: string }>("/payments/razorpay/start", {}, "POST", "");
    if (!next) return;
    try {
      const url = new URL(next.url);
      const state = url.searchParams.get("state");
      if (url.origin !== "https://auth.razorpay.com" || url.pathname !== "/authorize" || !state) throw Error();
      sessionStorage.setItem(stateKey, state);
      window.location.assign(url.href);
    } catch { setMessage("Could not start Razorpay. Allow site storage and try again."); }
  }
  if (connecting) return <p role="status">Verifying your Razorpay account…</p>;
  if (!q.data) return <p>{q.error?.message || "Loading payments…"}</p>;
  const { mode, enabled, rows, partner } = q.data;
  const connected = !!partner?.merchant;
  const live = mode === "razorpay";
  const canConnect = partner && (!connected || partner.reconnect);
  return (
    <>
      {message && <div role="status" className="px-box">{message}</div>}
      <section className="px-box">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2"><CreditCard size={20} />Razorpay</h3>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800">
            {partner?.reconnect ? "Reconnect required" : connected ? "Connected" : "Not connected"}
            {partner && (partner.mode === "live" ? " · Live" : " · Test")}
          </span>
        </div>
        {connected ? <>
          <p>Merchant account <strong>{partner.merchant}</strong></p>
          {partner.reconnect && <p role="alert">Access expired. Connect the same account to resume online payments.</p>}
        </> : <p>Use your own Razorpay account for UPI, cards and net banking. Complete account activation and bank verification with Razorpay.</p>}
        {partner ? <>
          <p className="flex items-start gap-2"><ShieldCheck size={18} className="shrink-0" />
            {partner.mode === "live"
              ? "Razorpay settles eligible payments to your linked bank account. Provider fees apply."
              : "Test mode only. No money will be collected or settled."}</p>
          {canConnect && <div><button className="primary" disabled={busy} onClick={connect}>
            {connected ? "Reconnect Razorpay" : "Connect Razorpay"} <ExternalLink size={16} />
          </button></div>}
          {connected && <DisconnectRazorpay disabled={busy} />}
        </> : <>
          <p>Razorpay Partner setup is pending. Contact platform support to enable account connections.</p>
          <div><button disabled>Connect Razorpay</button></div>
        </>}
      </section>
      <section className="px-box">
        <h3>Online payments · {enabled ? "On" : "Off"}</h3>
        <p>Cash on delivery stays available.</p>
        {mode === "simulation" && <p>{simulation}</p>}
        {mode === "razorpay_test" && <p>Razorpay test checkout only. No money will be charged.</p>}
        {live && !enabled && <p>Enabling live checkout lets customers pay this merchant real money.</p>}
        {mode && !partner?.reconnect && <div>
          <button className="primary" disabled={busy} onClick={() => send("/payments", {
            online: !enabled, ...(connected && { merchant: partner.merchant, mode }),
          }, "PUT")}>
            {enabled ? "Disable" : "Enable"} {live ? "live " : ""}online payments
          </button>
        </div>}
      </section>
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
          {r.order && <Link to="/dashboard/orders">Order #{r.order}</Link>}
        </div>
      ))}
    </>
  );
}
