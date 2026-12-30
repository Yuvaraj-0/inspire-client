import { useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronRight, Image, PlayCircle, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { confirmGuideStep, type GuideId, type GuideTopic, type SellerGuide, type SellerOrder } from "@/services/api";
import { core, useGuide } from "./topics";
import "./guide.css";

const optional = (t: GuideTopic) => t.id === "payments" || t.id === "domain";
const destinations: Record<GuideId, [string, string]> = {
  create: ["settings", "Edit store details"],
  product: ["products?new=1", "Open product editor"],
  website: ["website", "Open website editor"],
  checkout: ["settings", "Review settings"],
  share: ["", "Back to overview"],
  payments: ["payments", "Review payments"],
  domain: ["settings/domain", "Domain settings"],
  processing: ["orders", "View purchases"],
  shipping: ["orders", "View purchases"],
  delivery: ["orders", "View purchases"],
};
const captions: Record<GuideId, string> = {
  create: "Store name and available store slug before creation",
  product: "Product form with a category, price, description and Save product button",
  website: "Website editor with the design controls and Publish button",
  checkout: "Store settings with the optional WhatsApp number field",
  share: "Copy store URL and Open storefront in the dashboard header",
  payments: "Example Razorpay connection in test mode. Check the mode shown in your own account.",
  domain: "Domain setup with a sample hostname",
  processing: "New status set to processing before selecting Update status",
  shipping: "Example courier, tracking number and Mark shipped button",
  delivery: "Shipped order with the delivery status controls",
};

export function Instructions({ topic }: { topic: GuideTopic }) {
  return <ol className="sg-instructions">{topic.steps.map((step, i) =>
    <li key={step}><span aria-hidden>{i+1}</span>{step}</li>)}</ol>;
}

const paymentScreens = [
  ["Connect", "payments", "Choose whether to enable checkout automatically after approval. Select Set up payments and finish KYC on Razorpay."],
  ["Enable", "payments-enable", "Check your merchant ID, mode, KYC and bank status. After approval, you can pause or resume checkout here."],
  ["Buyer checkout", "payments-buyer", "Customers choose Razorpay under Payment method at regular checkout. Refresh Payments to find the resulting order."],
] as const;

export function PaymentExamples() {
  const [screen, setScreen] = useState(0);
  const [title, file, description] = paymentScreens[screen];
  const image = "/seller-guide/" + file + ".jpg";
  return <Dialog onOpenChange={open => { if (open) setScreen(0); }}>
    <DialogTrigger asChild>
      <button type="button" className="sg-link"><Image size={16}/>View setup screenshots</button>
    </DialogTrigger>
    <DialogContent className="sd-dialog max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 sm:rounded-2xl sm:p-6">
      <DialogTitle className="pr-6">Razorpay setup</DialogTitle>
      <DialogDescription>Examples from a test store. Live payments require an activated account and a live connection.</DialogDescription>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Setup screenshots">
        {paymentScreens.map(([label], index) => <button type="button" key={label} onClick={() => setScreen(index)}
          aria-pressed={screen === index} className="rounded-lg border border-indigo-100 px-3 py-2 text-sm font-medium text-indigo-800 aria-pressed:bg-indigo-700 aria-pressed:text-white">
          {label}
        </button>)}
      </div>
      <p aria-live="polite" className="text-sm">{description}</p>
      <a href={image} target="_blank" rel="noreferrer" aria-label="Open full-size screenshot">
        <img key={file} className="mx-auto max-h-[50dvh] rounded-lg border bg-white object-contain p-2" src={image} alt={title + " in a Razorpay test store"}/>
      </a>
    </DialogContent>
  </Dialog>;
}

export function Media({ topic, preview = false }: { topic: GuideTopic; preview?: boolean }) {
  const image = "/seller-guide/" + topic.screenshot + ".jpg";
  return <div className="sg-media">
    {topic.id === "payments" ? <PaymentExamples/> : <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={preview ? "sg-thumb" : "sg-link"}>
          {preview && <img alt="" src={image} loading="lazy"/>}
          <span><Image size={16}/>View screenshot</span>
        </button>
      </DialogTrigger>
      <DialogContent className="sd-dialog max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 sm:rounded-2xl sm:p-6">
        <DialogTitle className="pr-6">{topic.title}</DialogTitle>
        <DialogDescription>{captions[topic.id]}</DialogDescription>
        <a href={image} target="_blank" rel="noreferrer" aria-label="Open full-size screenshot">
          <img className="mx-auto max-h-[54dvh] rounded-lg border object-contain" src={image} alt={captions[topic.id]}/>
        </a>
        <Instructions topic={topic}/>
      </DialogContent>
    </Dialog>}
    {topic.video && <a className="sg-link" href={"https://www.youtube.com/watch?v=" + topic.video} target="_blank" rel="noopener noreferrer">
      <PlayCircle size={16}/>Watch on YouTube
    </a>}
  </div>;
}

export function StepAction({ topic, guide, url, close }: { topic: GuideTopic; guide: SellerGuide; url?: string; close?: () => void }) {
  if (!guide.tier) return null;
  if (topic.id === "share" && url) return <Button asChild size="sm">
    <a href={url} target="_blank" rel="noreferrer">Preview store <ArrowRight/></a></Button>;
  const [path, label] = topic.id === "product" && guide.full ? ["products","Manage catalog"] : destinations[topic.id];
  return <Button asChild size="sm"><Link onClick={close} to={"/dashboard/" + path}>{label}<ArrowRight/></Link></Button>;
}

export function FirstSteps() {
  const q = useGuide();
  const topic = q.data?.topics[0];
  if (!topic) return null;
  return <details className="sg-tip mb-4">
    <summary>How to set up your store</summary>
    <Instructions topic={topic}/><Media topic={topic}/>
  </details>;
}

export function Checklist({ url }: { url: string }) {
  const q = useGuide();
  const [selected, select] = useState<GuideId>();
  const [expanded, expand] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const guide = q.data;
  if (q.isError && !guide) return <div className="sd-panel sd-pad mb-5" role="alert">
    Couldn’t load the setup guide. <button className="sg-link" onClick={() => q.refetch()}>Retry guide</button>
  </div>;
  if (!guide?.tier) return null;
  const steps = guide.topics.filter(core);
  const extras = guide.topics.filter(optional);
  const todo = steps.find(t => !t.done);
  const current = guide.topics.find(t => t.id === selected) ?? todo ?? steps[steps.length-1];
  const completed = steps.filter(t => t.done).length;
  const open = expanded ?? !!todo;
  async function confirm() {
    if (busy || (current.id !== "share" && current.id !== "checkout")) return;
    setBusy(true); setError("");
    try {
      await confirmGuideStep(current.id, !current.done);
      const result = await q.refetch();
      if (result.isError) { setError("Saved. Refresh to see the updated checklist."); return; }
      select(undefined);
    } catch { setError("Couldn’t save your progress. Please try again."); }
    finally { setBusy(false); }
  }
  function row(topic: GuideTopic, i: number) {
    const active = current.id === topic.id;
    return <button className="sg-row" key={topic.id} aria-pressed={active} disabled={busy}
      onClick={() => { select(topic.id); setError(""); }}>
      <span className="sg-number" data-done={!!topic.done}>
        {topic.done ? <><Check size={15}/><span className="sr-only">Completed</span></> :
          optional(topic) ? <Sparkles size={13}/> : i+1}
      </span>
      {topic.title}<ChevronRight size={16}/>
    </button>;
  }
  return <section className="sd-panel sg-setup" aria-label="Store setup">
    <button className="sg-summary" onClick={() => expand(!open)} aria-expanded={open}>
      <span><span className="sg-heading">Store setup</span><span className="sg-plan">{guide.planName}</span>
        <small>{guide.templates} {guide.templates === 1 ? "template" : "templates"} · {guide.limit === null ? "Unlimited products" : "Up to " + guide.limit + " products"}</small>
      </span>
      <span className="sg-progress" aria-live="polite">{completed} of {steps.length} complete
        <progress value={completed} max={steps.length} aria-label="Setup progress"/></span>
      <ChevronDown size={19} className={open ? "rotate-180" : ""}/>
    </button>
    {open && <div className="sg-layout">
      <div className="sg-list">{steps.map(row)}
        {!!extras.length && <><div className="sg-optional">Optional tools</div>{extras.map(row)}</>}
      </div>
      <div className="sg-detail">
        <h3>{current.title}</h3>
        <Instructions topic={current}/>
        <Media topic={current} preview/>
        <div className="sg-actions">
          <StepAction topic={current} guide={guide} url={url}/>
          {(current.id === "checkout" || current.id === "share") &&
            <button type="button" className="sg-link" onClick={confirm} disabled={busy}>
              {busy ? "Saving…" : current.done ? "Undo completion" : current.id === "checkout" ? "I reviewed checkout" : "I shared my link"}
            </button>}
        </div>
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      </div>
    </div>}
  </section>;
}

export function OrderGuide({ status }: { status: SellerOrder["status"] }) {
  const { data } = useGuide();
  const id = status === "processing" ? "shipping" : ["shipped","out_for_delivery"].includes(status) ? "delivery" : "processing";
  const topic = data?.topics.find(t => t.id === id);
  if (!topic || status === "delivered" || status === "cancelled") return null;
  return <details className="sg-tip" open>
    <summary>{topic.title}</summary>
    <Instructions topic={topic}/><Media topic={topic}/>
  </details>;
}
