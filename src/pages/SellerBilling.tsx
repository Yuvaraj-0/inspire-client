import PageGuide from "@/components/seller/guide/PageGuide";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Crown, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import { loadCheckout } from "@/lib/checkoutSdk";
import { planChanged } from "@/lib/planRefresh";
import { PageTitle } from "@/components/seller/DashboardUI";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useSellerData } from "@/components/seller/sellerData";
import { Button } from "@/components/ui/button";
import { getBilling, getSellerSupport, setDevelopmentPlan, subscribePlan, type PlanOption } from "@/services/api";
import { BillingPlanCard } from "@/components/seller/billing/BillingPlanCard";
import { BillingFAQ, PlanUsageSummary } from "@/components/seller/billing/BillingOverview";
import "@/components/seller/billing/billing.css";

export default function SellerBilling() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const billing = useSellerData("billing", getBilling);
  const support = useSellerData("support", getSellerSupport);
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const mounted = useRef(false);
  const popup = useRef<{ close(): void } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; popup.current?.close(); };
  }, []);
  const refresh = useCallback(async () => {
    await Promise.all(["billing", "overview", "store"].map(section =>
      cache.invalidateQueries({ queryKey: ["seller", user?.id, section] })));
  }, [cache,user?.id]);
  const state = billing.data;
  useEffect(() => {
    if (!waiting || state?.plan !== "free") return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      void refresh();
      if (++attempts >= 10) window.clearInterval(timer);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [waiting, state?.plan, refresh]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 3500);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function switchPlan({id:plan,name}: PlanOption) {
    if (busy) return;
    setBusy(true); setSwitching(plan); setError(""); setFeedback("");
    try {
      await setDevelopmentPlan(plan);
      await planChanged(cache);
      if (mounted.current) setFeedback(name + " preview enabled");
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : "Could not switch plans");
    } finally {
      if (mounted.current) { setBusy(false); setSwitching(""); }
    }
  }

  async function upgrade(option:PlanOption) {
    if (busy) return;
    setBusy(true); setError(""); setNotice(""); setWaiting(false);
    try {
      await loadCheckout();
      if (!mounted.current) return;
      const { key, subscriptionId } = await subscribePlan(option.id, state?.revision);
      if (!mounted.current) return;
      const checkout = new window.Razorpay({
        key, subscription_id: subscriptionId, name: option.name+" subscription", description: "₹"+option.price+" per month",
        prefill: { email: user?.email },
        handler: () => {
          if (!mounted.current) return;
          setBusy(false); setWaiting(true); setError(""); setNotice(""); void refresh();
        },
        modal: { ondismiss: () => {
          if (!mounted.current) return;
          setBusy(false); setNotice("Checkout closed. You can resume it here."); void refresh();
        } },
      });
      checkout.on("payment.failed", () => {
        if (!mounted.current) return;
        setBusy(false); setError("Payment failed. You can retry checkout."); checkout.close(); void refresh();
      });
      popup.current = checkout;
      checkout.open();
    } catch (err) {
      if (!mounted.current) return;
      setBusy(false); setError(err instanceof Error ? err.message : "Unable to open checkout"); void refresh();
    }
  }

  if (billing.isError) return <><PageGuide name="billing"/><p role="alert">Could not load billing. <Button onClick={refresh}>Retry</Button></p></>;
  if (!state) return <p role="status">Loading billing…</p>;
  const development = state.developmentSwitching && state.status === "development";
  const resume = ["creating","created"].includes(state.status);
  const startable = resume || ["inactive","expired","cancelled","completed"].includes(state.status);
  const awaiting = state.plan === "free" && ((waiting && state.pending) || state.status === "authenticated");
  const current = state.plans.find(p => p.id === state.plan)!;
  return <section className="bp-billing">
    <PageGuide name="billing"/>
    <PageTitle title="Billing & plans" subtitle={null}>
      <Button variant="outline" disabled={billing.isFetching || busy} onClick={async () => {
        setFeedback(""); await refresh(); setFeedback("Billing refreshed");
      }}>
        <RefreshCw className={billing.isFetching ? "animate-spin" : ""}/>Refresh billing
      </Button>
    </PageTitle>
    <PlanUsageSummary state={state} current={current} development={development}/>
    {feedback && <div role="status" className="sd-feedback"><Check size={17}/>{feedback}</div>}
    {error && <div className="mb-4" role="alert"><span>{error}</span></div>}
    <div className="bp-plans">
        {state.plans.map(option => {
          const {id,name,price} = option;
          const active = state.plan === id;
          const premium = option.features.premiumTools;
          const checkout = option.checkout && state.plan === "free" && !development && (!state.pending||id===state.requestedTier);
          return <BillingPlanCard key={id} option={option} active={active} development={development} support={support.data} whatsappConfigured={state.whatsappConfigured}>
            {active ? <Link className="bp-active-link" to={id==="free" ? "/dashboard/products" : premium?"/dashboard/marketing/campaigns":"/dashboard/website"}>
              {id==="free" ? "Manage products" : premium?"Open marketing":"Explore templates"} <ArrowRight size={16}/>
            </Link> : development ?
              <Button variant={id==="free" ? "outline" : "default"} disabled={busy} className="w-full" onClick={() => switchPlan(option)}>
                {switching===id ? <><LoaderCircle className="animate-spin"/>Switching…</> :
                  id==="free" ? "Switch to " + name : <>{premium ? <Crown/> : <Sparkles/>}Try {name} for free<ArrowRight/></>}
              </Button>
              : checkout && startable && <Button className="w-full" disabled={busy} onClick={()=>upgrade(option)}>
                {busy ? <><LoaderCircle className="animate-spin"/>Opening checkout…</> : resume ? "Resume checkout" : "Upgrade to "+name}
                {!busy && <ArrowRight/>}
              </Button>}
            {state.status !== "manual" && !development && !active && id!=="free" && !option.checkout && <div className="bp-setup">Subscription checkout is unavailable.</div>}
            {checkout && <div className="bp-checkout">
              <span>{name} · ₹{price}/month</span>
              {!startable && !state.pending && <span>Check your existing subscription before starting another checkout.</span>}
              {awaiting && <p role="status">Awaiting payment confirmation</p>}
              {notice && <p role="status">{notice}</p>}
            </div>}
          </BillingPlanCard>;
        })}
    </div>
    <BillingFAQ state={state} development={development}/>
  </section>;
}
