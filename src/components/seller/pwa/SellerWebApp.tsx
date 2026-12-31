import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, BellRing, Check, Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { request } from "@/services/api";
import { customHost } from "@/lib/domain";
import { sellerApp } from "@/lib/sellerApp";
import { useOrderAlerts } from "../useOrderAlerts";
import { savedDevice, endSellerPush, pushPath } from "./device";
import { canPush, connectPush } from "./push";
import "./seller-web-app.css";

import { apple, useInstallation, useWorker } from "./installation";

function usePhoneAlerts(owner: string, installed: boolean) {
  const { worker, failed, retry } = useWorker();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [bound, setBound] = useState(() => savedDevice()?.owner === owner);
  const [attempt, setAttempt] = useState(0);
  const needsInstall = apple() && !installed;
  const supported = canPush() && !needsInstall;
  const [denied, setDenied] = useState(supported && Notification.permission === "denied");
  useEffect(() => {
    if (!worker || !supported) return;
    let disposed = false;
    async function sync() {
      setBusy(true);
      setMessage("");
      try {
        const previous = savedDevice();
        const granted = Notification.permission === "granted";
        setDenied(Notification.permission === "denied");
        if (previous && (previous.owner !== owner || !granted)) await endSellerPush();
        if (disposed) return;
        setBound(savedDevice()?.owner === owner);
        const config = await request<{ publicKey: string | null }>(pushPath, { cache: "no-store" });
        if (disposed) return;
        setKey(config.publicKey || "");
        if (!config.publicKey) {
          setMessage("Phone alerts are unavailable. You’ll still see new orders here.");
        } else if (savedDevice()?.owner === owner && granted) {
          await connectPush(owner, worker, config.publicKey);
          if (!disposed) setEnabled(true);
        }
      } catch {
        if (!disposed) setMessage("Couldn’t check phone alerts. Check your connection and retry.");
      } finally { if (!disposed) setBusy(false); }
    }
    void sync();
    return () => { disposed = true; };
  }, [worker, supported, owner, attempt]);
  useEffect(() => {
    const check = () => {
      if (!document.hidden && supported && !busy && (denied !== (Notification.permission === "denied") ||
          enabled !== (savedDevice()?.owner === owner && Notification.permission === "granted"))) {
        setEnabled(false);
        setAttempt(n => n + 1);
      }
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("storage", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("storage", check);
    };
  }, [busy, owner, enabled, supported, denied]);
  async function toggle() {
    if (busy) return;
    setMessage("");
    if (!bound && failed) return retry();
    if (!bound && (!worker || !key)) return setAttempt(n => n + 1);
    setBusy(true);
    try {
      if (bound) {
        await endSellerPush();
        setBound(false);
        setEnabled(false);
        toast("Phone alerts are off. You’ll still see orders in the dashboard.");
      } else {
        // Safari requires a direct gesture. Do not await a network request before asking.
        const permission = await Notification.requestPermission();
        setDenied(permission === "denied");
        if (permission !== "granted") return;
        await connectPush(owner, worker, key);
        setBound(true);
        setEnabled(true);
        toast("Order alerts are on for this device.");
      }
    } catch {
      setMessage("Couldn’t turn on phone alerts. Please try again.");
    } finally { setBusy(false); }
  }
  const hint = needsInstall ? "Open from your Home Screen to enable iPhone alerts." :
    !supported ? "New orders appear here while the dashboard is open." :
    denied ? "Notifications are blocked. Allow them in your browser or device settings." :
    failed ? "Couldn’t start the app. Check your connection and retry." :
    message || (enabled ? "Order alerts are on for this device." : "Get notified about new orders, even with the app closed.");
  return { enabled, bound, busy, hint, toggle, canToggle: bound || (supported && !denied),
    pending: !worker && !failed && !bound, retry: !bound && (failed || (!key && !!message)) };
}

const AppContext = createContext<{
  install: ReturnType<typeof useInstallation>;
  alerts: ReturnType<typeof usePhoneAlerts>;
} | null>(null);

export function SellerAppPanel({ settings = false }: { settings?: boolean }) {
  const state = useContext(AppContext);
  if (!state) return null;
  const { install, alerts } = state;
  if (!settings && install.installed && alerts.enabled) return null;
  return <section aria-label="Seller app" className="sd-panel seller-web-app">
    <img width="44" height="44" src="/seller-192.png" alt=""/>
    <div className="seller-web-copy">
      <h3>TechVStore Seller {install.installed && <small><Check size={14}/> Installed</small>}</h3>
      <p role="status">{alerts.hint}</p>
    </div>
    <div className="seller-web-actions">
      {!install.installed && <Button type="button" variant={alerts.canToggle ? "outline" : "default"} onClick={install.install}>
        <Download/>Install app
      </Button>}
      {alerts.canToggle && <Button type="button" disabled={alerts.busy || alerts.pending} onClick={alerts.toggle}
        variant={alerts.bound ? "outline" : "default"}>
        {alerts.busy || alerts.pending ? <LoaderCircle className="animate-spin"/> : alerts.bound ? <BellRing/> : <Bell/>}
        {alerts.retry ? "Retry alerts" : alerts.bound ? "Turn off alerts" : "Enable alerts"}
      </Button>}
    </div>
    <Dialog open={install.guide} onOpenChange={install.setGuide}>
      <DialogContent className="sd-dialog w-[calc(100vw-32px)] rounded-2xl max-h-[85dvh] overflow-y-auto">
        <DialogTitle>Install TechVStore Seller</DialogTitle>
        <DialogDescription>Open your dashboard from your Home Screen. Updates install automatically.</DialogDescription>
        {!isSecureContext ? <p>Open your dashboard over HTTPS to install.</p> : <ol className="list-decimal pl-5 space-y-3 text-sm">
          {apple() ? <>
            <li>Open this dashboard in Safari and tap <b>Share</b>.</li>
            <li>Select <b>Add to Home Screen</b>. Leave <b>Open as Web App</b> on if shown, then tap <b>Add</b>.</li>
            <li>Open the new icon and sign in if asked. On iOS 16.4 or later, tap <b>Enable alerts</b> and allow notifications.</li>
          </> : <>
            <li>Open this dashboard in Chrome and tap the <b>⋮</b> menu.</li>
            <li>Choose <b>Install app</b> or <b>Add to Home screen</b>, then confirm installation.</li>
            <li>Open TechVStore Seller and choose <b>Enable alerts</b> to receive new orders.</li>
          </>}
        </ol>}
      </DialogContent>
    </Dialog>
  </section>;
}

function WebSession({ owner, children }: { owner: string; children: ReactNode }) {
  const install = useInstallation();
  const alerts = usePhoneAlerts(owner, install.installed);
  const { banner, markRead } = useOrderAlerts(owner);
  const navigate = useNavigate();
  const seen = useRef("");
  useEffect(() => {
    if (!banner || seen.current === banner.id) return;
    seen.current = banner.id;
    if (alerts.enabled) return;
    const id = toast(banner.test ? "New test order" : "New order", {
      duration: 8500,
      action: { label: "View order", onClick: () => {
        void markRead(banner.id);
        navigate("/dashboard/orders?order=" + banner.id, { state: { fromAlert: true } });
      } },
    });
    return () => { toast.dismiss(id); };
  }, [banner, alerts.enabled, navigate, markRead]);
  return <AppContext.Provider value={{ install, alerts }}>{children}</AppContext.Provider>;
}

export function SellerWebApp({ owner, children }: { owner: string; children: ReactNode }) {
  if (sellerApp || customHost) return <>{children}</>;
  return <WebSession owner={owner}>{children}</WebSession>;
}
