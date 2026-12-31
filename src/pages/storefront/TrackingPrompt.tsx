import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Copy, ShieldAlert, Truck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/context/AuthContext";
import { authPage } from "@/lib/authDestination";
import { customHost } from "@/lib/domain";
import { useShop } from "./Storefront";
import { useMapping } from "./DomainRouter";
import { rememberTracking } from "./account/trackingHandoff";

type Props = { id: string; receiptKey: string };

// Customer authentication always happens on the verified platform origin.
// The same private tracking page can open in another tab to keep WhatsApp sharing accessible.
function PlatformTracking({ id, receiptKey, children }: Props & { children: string }) {
  const { root } = useShop();
  const { data } = useMapping();
  if (!data) return <p role="status">Checking the store address…</p>;
  const target = new URL(root + "/track/" + id, data.platform);
  target.search = "?save=1";
  target.hash = receiptKey;
  return <a className="co-track-action" href={target.href} target="_blank" rel="noreferrer">{children}<ArrowRight size={17}/></a>;
}

export function SaveTracking({ id, receiptKey, auto = false, separate = false }: Props & {
  auto?: boolean; separate?: boolean;
}) {
  const { root, store } = useShop();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const label = user ? "Save to My orders" : "Sign in to track";
  const path = root + "/account/orders/" + id + "/track";
  const start = useCallback(() => {
    if (!rememberTracking(store.id, id, receiptKey)) {
      setFailed(true);
      return;
    }
    navigate(user ? path : authPage("/signin", path), {replace: auto});
  }, [store.id, id, receiptKey, navigate, user, path, auto]);
  useEffect(() => {
    if (!auto || customHost || loading || user || started.current) return;
    started.current = true;
    start();
  }, [auto, loading, user, start]);
  if (customHost) return <PlatformTracking id={id} receiptKey={receiptKey}>{label}</PlatformTracking>;
  if (separate) return <Link className="co-track-action" target="_blank" rel="noreferrer"
    to={root + "/track/" + id + "?save=1#" + receiptKey}>{label}<ArrowRight size={17}/></Link>;
  return <>
    <button type="button" className="co-track-action" onClick={start}>{label}<ArrowRight size={17}/></button>
    {failed && <p role="alert">Allow session storage to save tracking, or keep your private link and continue as a guest.</p>}
  </>;
}

export default function TrackingPrompt({ id, receiptKey, whatsapp }: Props & { whatsapp: boolean }) {
  const { root } = useShop();
  const [step, setStep] = useState<"ask" | "warn" | "closed">("ask");
  const [notice, setNotice] = useState("");
  const warning = step === "warn";
  const action = useRef<HTMLDivElement>(null);
  const guest = root + "/track/" + id + "#" + receiptKey;
  async function copy() {
    try {
      const path = customHost ? guest.slice(root.length) : guest;
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setNotice("Private tracking link copied. Keep it safe.");
    } catch { setNotice("Open Track order on your receipt and bookmark the page."); }
  }
  function dismiss() {
    setStep(warning ? "closed" : "warn");
  }
  useEffect(() => {
    if (warning) action.current?.querySelector<HTMLElement>("button,a")?.focus({preventScroll:true});
  }, [warning]);
  return <>
    <Dialog open={step !== "closed"} onOpenChange={open => { if (!open) dismiss(); }}>
      <DialogContent className="co-tracking-dialog" onCloseAutoFocus={event => {
        event.preventDefault();
        document.getElementById("receipt-tracking")?.focus({preventScroll:true});
      }}>
        <div className="co-track-icon" data-warning={warning}>
          {warning ? <ShieldAlert size={26}/> : <Truck size={26}/>}
        </div>
        <span className="co-track-status"><Check size={16}/>Order confirmed · #{id.slice(-8)}</span>
        <div aria-live="polite">
          <DialogTitle>{warning ? "Continue as a guest?" : "Track your order"}</DialogTitle>
          <DialogDescription>{warning
            ? "Without signing in, you can’t track this order in My orders. Save your private link to track delivery as a guest. Your order is confirmed."
            : "Sign in or create an account to save delivery updates in My orders and check them on any device."}</DialogDescription>
        </div>
        {whatsapp && <p className="co-track-note">Return to this receipt to send your order to the seller on WhatsApp.</p>}
        <div ref={action}><SaveTracking id={id} receiptKey={receiptKey} separate={whatsapp}/></div>
        {warning && <button type="button" className="co-track-copy" onClick={copy}><Copy size={16}/>Copy private tracking link</button>}
        {notice && <p role="status">{notice}</p>}
        <button type="button" className="co-track-skip" onClick={dismiss}>{warning ? "Continue as guest" : "Not now"}</button>
      </DialogContent>
    </Dialog>
    {step === "closed" && <div className="co-track-later">
      <SaveTracking id={id} receiptKey={receiptKey} separate={whatsapp}/>
      <button className="co-track-copy" type="button" onClick={copy}><Copy size={16}/>Copy private tracking link</button>
      {notice && <p role="status">{notice}</p>}
    </div>}
  </>;
}
