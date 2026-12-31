import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { Network } from "@capacitor/network";
import { toast } from "sonner";
import { installSellerApp, type SubscriptionCheckout } from "@/lib/sellerApp";
import { apiEndpoint } from "@/lib/apiEndpoint";
import { authDestination } from "@/lib/authDestination";
import { request } from "@/services/api";
import type { AuthUser } from "@/context/AuthContext";
import type { QueryClient } from "@tanstack/react-query";

const site = "https://techvstore.vercel.app";
const pending = "seller-google-request";
const billing = Capacitor.getPlatform() === "android" ? registerPlugin<{
  open(options: SubscriptionCheckout): Promise<{status: "submitted" | "cancelled"}>;
  clear(): Promise<void>;
}>("SellerBilling") : undefined;
const native = Capacitor.isNativePlatform();
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

function browse(url: string) {
  if (new URL(url).protocol !== "https:") return;
  if (!native) { window.open(url, "_blank", "noopener,noreferrer"); return; }
  void Browser.open({url}).catch(() => toast.error("Couldn’t open the browser. Please try again."));
}

async function google(destination: string) {
  try {
    const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
    const challenge = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
    localStorage.setItem(pending, JSON.stringify({ verifier, destination, time: Date.now() }));
    await Browser.open({ url: apiEndpoint("/auth/google?mobile=" + challenge) });
  } catch {
    localStorage.removeItem(pending);
    toast.error("Couldn’t start Google sign-in. Try again or sign in with email.");
  }
}

async function finishGoogle(link: string) {
  const url = new URL(link);
  if (url.protocol !== "techvstoreseller:" || url.host !== "auth" || url.pathname !== "/google") return;
  const saved = localStorage.getItem(pending);
  if (!saved || localStorage.getItem("token")) return;
  localStorage.removeItem(pending);
  if (Capacitor.getPlatform() === "ios") void Browser.close().catch(() => {});
  try {
    const { time, verifier, destination } = JSON.parse(saved);
    const code = url.searchParams.get("code");
    if (Date.now() - time > 600000 || !code || !/^[a-f0-9]{64}$/.test(code)) throw Error();
    const session = await request<{ token: string; user: AuthUser }>("/auth/mobile/exchange", {
      method: "POST", body: JSON.stringify({ code, verifier }),
    });
    if (localStorage.getItem("token") || !session.user?.id || !session.token) return;
    localStorage.setItem("user", JSON.stringify(session.user));
    localStorage.setItem("token", session.token);
    const target = authDestination(destination);
    window.location.replace(target.startsWith("/dashboard") ? target : "/dashboard");
  } catch { toast.error("Google sign-in didn’t finish. Please try again."); }
}

export function startNative(cache: QueryClient) {
  installSellerApp({
    site, google, browse,
    checkout: billing ? async options => {
      if (!options.key?.startsWith("rzp_test_")) throw new Error("This build only supports Razorpay test checkout.");
      try {
        return (await billing.open(options)).status;
      } catch {
        throw new Error("Razorpay could not complete checkout. Refresh billing before retrying.");
      }
    } : undefined,
  });
  window.addEventListener("account-signout", () => {
    localStorage.removeItem(pending);
    void billing?.clear().catch(() => {});
    cache.clear();
  });
  document.addEventListener("click", event => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!link || event.defaultPrevented || link.download) return;
    const path = link.getAttribute("href") || "";
    if (["/privacy", "/terms", "/seller-agreement"].includes(path)) {
      event.preventDefault();
      browse(site + path);
    } else if (link.protocol === "https:" && link.hostname !== location.hostname) {
      event.preventDefault();
      browse(link.href);
    }
  }, true);
  if (!native) return;

  const refresh = () => {
    window.dispatchEvent(new Event("seller-resume"));
    void cache.invalidateQueries({ queryKey: ["seller"] });
    void cache.invalidateQueries({ queryKey: ["premium"] });
  };
  void App.addListener("appUrlOpen", ({url}) => void finishGoogle(url));
  void App.getLaunchUrl().then(result => { if (result?.url) void finishGoogle(result.url); });
  void App.addListener("appStateChange", ({isActive}) => {
    if (isActive) refresh();
    else window.dispatchEvent(new Event("seller-pause"));
  });
  void Browser.addListener("browserFinished", refresh);
  void Network.addListener("networkStatusChange", ({connected}) => {
    if (connected) refresh();
    else window.dispatchEvent(new Event("seller-pause"));
  });
  void Keyboard.addListener("keyboardWillShow", () => document.body.classList.add("typing"));
  void Keyboard.addListener("keyboardWillHide", () => document.body.classList.remove("typing"));
  if (Capacitor.getPlatform() === "android") {
    void App.addListener("backButton", () => {
      const preview = document.querySelector<HTMLDialogElement>("dialog.tg-modal[open]");
      if (preview) {
        // The gallery uses the native dialog's cancel event to restore the editor.
        preview.dispatchEvent(new Event("cancel", { cancelable: true }));
      } else if (document.querySelector('[role="dialog"],[role="alertdialog"],[role="listbox"]')) {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      } else if (location.pathname === "/dashboard" || location.pathname === "/signin") {
        void App.minimizeApp();
      } else if (history.state?.idx > 0) {
        history.back();
      } else {
        window.dispatchEvent(new Event("seller-home"));
      }
    });
  }
}
