import { type ReactNode, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Check, CreditCard, ExternalLink, RefreshCw, ShieldCheck, Store } from "lucide-react";
import { Media, PaymentExamples } from "@/components/seller/guide/Guide";
import { useGuide } from "@/components/seller/guide/topics";
import { storeUrl } from "@/lib/domain";
import type { StoreSettings } from "@/services/api";
import type { Approval, PaymentSettings } from "./Payments";
import MerchantVerification from "./MerchantVerification";
import "./razorpay-setup.css";

const approval: Record<Approval, [string, string]> = {
  not_started: ["Not started", "Connect first to check your KYC and settlement bank details."],
  in_progress: ["In progress", "Finish setup in the original tab. If you closed it, start again here."],
  awaiting_confirmation: ["Awaiting confirmation", "We’re waiting for Razorpay’s approval update. If your account already shows Active there, contact TechVStore support."],
  kyc_pending: ["KYC pending", "Finish verification on Razorpay before enabling checkout."],
  under_review: ["Under review", "Razorpay is reviewing your details. You can leave this page and check back later."],
  needs_clarification: ["Needs info", "Open Razorpay and submit the missing details. Checkout stays off during review."],
  activated: ["Active", "Razorpay approved this merchant for payments. Bank verification is tracked separately."],
  suspended: ["Suspended", "Checkout is paused. Check Razorpay for the reason and contact their support before resuming."],
  rejected: ["Rejected", "Razorpay declined this application. Check their dashboard for next steps."],
};

type SetupProps = {
  settings: PaymentSettings;
  busy: boolean;
  refreshing: boolean;
  refresh: () => void;
  connect: (autoEnable: boolean) => void;
  disconnect: ReactNode;
  toggle: ReactNode;
};

function SetupStep({ number, title, done, children }: {
  number: number; title: string; done: boolean; children: ReactNode;
}) {
  return <li className="rz-step" data-done={done}>
    <span className="rz-index">{done ? <><Check size={16}/><span className="sr-only">Complete</span></> : number}</span>
    <div><h4>{title}</h4>{children}</div>
  </li>;
}

export default function RazorpaySetup({ settings, busy, refreshing, refresh, connect, disconnect, toggle }: SetupProps) {
  const { store } = useOutletContext<{store: StoreSettings}>();
  const guide = useGuide().data?.topics.find(topic => topic.id === "payments");
  const { partner, enabled, mode } = settings;
  const [auto, setAuto] = useState(false);
  const [label, guidance] = approval[partner?.status || "not_started"];
  const connected = !!partner?.merchant && !partner.reconnect;
  const on = connected && enabled;
  const live = partner?.mode === "live";
  const testing = connected && partner.mode === "test" && mode === "razorpay_test" && partner.testAvailable;
  const verified = on && !!partner?.lastOrder;
  const preview = !partner?.merchant && (mode === "simulation" || mode === "razorpay_test");
  const status = !partner ? "Platform setup pending" : partner.reconnect ? "Reconnect required" :
    !connected ? "Not connected" : "Connected";
  return <>
    <section className="px-box rz-setup" aria-labelledby="rz-heading">
      <header className="rz-heading">
        <div className="rz-brand"><span><CreditCard size={23}/></span>
          <div><h3 id="rz-heading">Accept online payments</h3>
            <p>{live ? <>Customers pay into the Razorpay account you connect to <strong>{store.name}</strong>.</> :
              <>Test mode for <strong>{store.name}</strong>. No money moves. Any changes you make on Razorpay affect your account.</>}</p>
          </div>
        </div>
        <button onClick={refresh} disabled={busy || refreshing}><RefreshCw size={15} className={refreshing ? "animate-spin" : ""}/>Refresh status</button>
      </header>
      <div className="rz-body">
        <ol className="rz-steps">
          <SetupStep number={1} title="Connect your Razorpay account" done={connected}>
            {!partner?.available ? <>
              <p>TechVStore is waiting for Razorpay Partner setup. Use Support to check availability. Cash on delivery stays available.</p>
              <button disabled>Set up payments</button>
              {preview && <a className="rz-text" href="#checkout-preview">Try {mode === "simulation" ? "a local simulation" : "test checkout"} instead</a>}
            </> : connected ? <>
              <p>Connected to <strong>{partner.merchant}</strong> in {partner.mode} mode. Select this merchant in Razorpay before editing your details.</p>
            </> : <>
              <p>Sign in or register on Razorpay and authorize TechVStore. New sellers can complete KYC and add a bank account there. Return in this tab.</p>
              {partner.reconnect && <p role="alert">Access expired for {partner.merchant}. Reconnect this same account to continue.</p>}
              <label className="rz-consent">
                <input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} disabled={busy}/>
                <span>Automatically enable {live ? "live" : "test"} checkout for {store.name} after Razorpay approves the account I connect.
                  <small>{live ? "Live checkout accepts real payments." : "Test mode only. No money moves."} Leave unchecked to enable it yourself.</small>
                </span>
              </label>
              <button className="primary" disabled={busy || refreshing} onClick={() => connect(auto)}>
                {partner.merchant ? "Reconnect Razorpay" : partner.status === "in_progress" ? "Restart setup" : "Set up payments"} <ExternalLink size={15}/>
              </button>
            </>}
          </SetupStep>
          <SetupStep number={2} title="Payment activation" done={connected && !!partner?.ready}>
            <p role="status">{partner?.reconnect ? "Reconnect to see current verification details." : <><strong>{label}</strong> · {testing
              ? "Razorpay hasn’t confirmed activation for this connection. You can test checkout while you wait. Live payments stay off."
              : guidance}</>}</p>
            {connected ? <MerchantVerification verification={partner.verification}/> :
              <a href="https://dashboard.razorpay.com/" target="_blank" rel="noopener noreferrer" className="rz-text">
                Open Razorpay Dashboard <ExternalLink size={14}/>
              </a>}
          </SetupStep>
          <SetupStep number={3} title="Customer checkout" done={on}>
            <p>{on ? live ? "Live checkout is on. Customers can make real payments." : "Test checkout is on. No money is collected or settled." :
              testing ? "Check Razorpay access and allow sandbox orders on this store. Test orders can use stock. No money moves." :
              partner?.paused ? "Checkout is paused. Resume it yourself once the account is active." :
              connected && partner.autoEnable ? "Checkout will turn on automatically after approval. You can pause this at any time." :
              partner?.ready ? live ? "Enabling checkout accepts real payments." : "You can enable test payments now. No money will move." :
              "Online checkout stays off until Razorpay confirms approval and you give permission."}</p>
            {connected && toggle}
          </SetupStep>
          <SetupStep number={4} title={verified ? live ? "Checkout verified" : "Test payment verified" : "Check a customer order"} done={verified}>
            {verified ? <><p>{live ? "A captured payment created an order for this store." : "A test checkout created an order. No money was collected."}</p>
              <Link className="rz-text" to={"/dashboard/orders?order=" + partner.lastOrder}>View order #{partner.lastOrder.slice(-8)}</Link></>
            : <p>Once enabled, open your store, add a product to the cart and choose Checkout. Select Razorpay under Payment method.
              {live ? " Check the next real customer payment in Transactions." :
                " In test mode, complete a test payment and refresh this page to see the order."}</p>}
            <a href={storeUrl(store)} target="_blank" rel="noopener noreferrer"><Store size={16}/>Preview storefront</a>
          </SetupStep>
        </ol>
        <aside className="rz-aside">
          <h4>Connection status</h4>
          <div role="status" className="rz-badges">
            <span data-active={connected}>{status}</span>
            {partner && <span>{live ? "Live mode" : "Test mode"}</span>}
          </div>
          <dl>
            <div><dt>Payment activation</dt><dd>{partner?.reconnect ? "Reconnect first" : label}</dd></div>
            <div><dt>Customer checkout</dt><dd>{on ? live ? "Live" : "Test only" : "Off"}</dd></div>
            <div><dt>Cash on delivery</dt><dd>Available</dd></div>
          </dl>
          {connected && <p>{partner.confirmedAt && <>Last update <time dateTime={partner.confirmedAt}>{new Date(partner.confirmedAt).toLocaleString()}</time>. </>}
            Refresh shows the latest status Razorpay has sent. Check Razorpay directly for any missing status.</p>}
          <p>WhatsApp orders use a separate checkout.</p>
          <div className="rz-safety"><ShieldCheck size={18}/><p>Enter bank details and KYC documents only on Razorpay. Never share passwords, OTPs or secret keys with support.</p></div>
          {guide ? <Media topic={guide}/> : <PaymentExamples/>}
          {partner?.merchant && disconnect}
        </aside>
      </div>
    </section>
    {preview && <section id="checkout-preview" className="px-box rz-preview" aria-label="Test checkout">
      <div><h3>{mode === "simulation" ? "Local payment simulation" : "Merchant test checkout"} · {enabled ? "On" : "Off"}</h3>
        <p>{mode === "simulation" ? "Try the buyer journey without a Razorpay account. No money moves and no merchant is connected." :
          "This store has a separately configured Razorpay test account. No money will be collected."}</p>
        {enabled && <p>Open the store, add a product and go to Checkout. Choose <strong>{mode === "simulation" ? "Online payment simulation" : "Razorpay test checkout"}</strong> under Payment method.
          {mode === "simulation" && " Choose a simulation result, then select Place order. A successful simulation creates a test order."}</p>}
      </div>
      <div className="px-row">{toggle}
        {enabled && <a href={storeUrl(store)} target="_blank" rel="noopener noreferrer">Try buyer checkout <ExternalLink size={15}/></a>}
      </div>
    </section>}
  </>;
}
