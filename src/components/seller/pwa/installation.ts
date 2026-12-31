import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type InstallPrompt = Event & { prompt(): Promise<void> };
const standalone = () => window.matchMedia?.("(display-mode: standalone)").matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;
export const apple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function useInstallation() {
  const prompt = useRef<InstallPrompt>();
  const [installed, setInstalled] = useState(standalone);
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    const elements = [
      Object.assign(document.createElement("link"), { rel: "manifest", href: "/seller.webmanifest" }),
      Object.assign(document.createElement("meta"), { name: "apple-mobile-web-app-title", content: "TechVStore Seller" }),
      Object.assign(document.createElement("meta"), { name: "theme-color", content: "#062f2b" }),
    ];
    function capture(event: Event) {
      event.preventDefault();
      prompt.current = event as InstallPrompt;
    }
    function done() {
      setInstalled(true);
      setGuide(false);
      prompt.current = undefined;
    }
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    document.head.append(...elements);
    return () => {
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", done);
      elements.forEach(element => element.remove());
    };
  }, []);
  async function install() {
    if (prompt.current) {
      const event = prompt.current;
      prompt.current = undefined;
      try { await event.prompt(); return; } catch { /* Show the browser steps below. */ }
    }
    setGuide(true);
  }
  return { installed, install, guide, setGuide };
}

export function useWorker() {
  const [worker, setWorker] = useState<ServiceWorkerRegistration>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let disposed = false;
    let hadWorker = !!navigator.serviceWorker.controller;
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => {
      if (!document.hidden && navigator.onLine) void registration?.update().catch(() => {});
    };
    const changed = () => {
      if (hadWorker) toast("An update is ready", {
        description: "It will apply next time you open the app.",
        action: { label: "Reload", onClick: () => location.reload() },
      });
      hadWorker = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    navigator.serviceWorker.register("/seller-sw.js", { scope: "/dashboard", updateViaCache: "none" })
      .then(async reg => {
        registration = reg;
        if (!reg.active) await navigator.serviceWorker.ready;
        if (!disposed) setWorker(reg);
      })
      .catch(() => { if (!disposed) setFailed(true); });
    const timer = window.setInterval(check, 60 * 60 * 1000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      disposed = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
    };
  }, [attempt]);
  return { worker, failed, retry: () => { setFailed(false); setAttempt(n => n + 1); } };
}
