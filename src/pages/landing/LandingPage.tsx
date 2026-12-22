import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, CircleCheck, LayoutTemplate,
  Maximize2, Menu, Package, Store, Truck, UsersRound, X,
} from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { registry } from "@/components/storefront/templates/registry";
import { authPage } from "@/lib/authDestination";
import { apiEndpoint } from "@/lib/apiEndpoint";
import StoreIllustration from "./StoreIllustration";
import haven from "./haven.webp";
import relay from "./relay.webp";
import vista from "./vista.webp";
import havenPhone from "./haven-phone.webp";
import relayPhone from "./relay-phone.webp";
import vistaPhone from "./vista-phone.webp";
import "./landing.css";

const dashboard = "https://techvstore-dashboard.vercel.app";
const signup = dashboard + "/signup";
const signin = dashboard + "/signin";
const billing = dashboard + authPage("/signup", "/dashboard/billing");

const features = [
  [LayoutTemplate, "Storefront builder", "Choose a template and add your own logo, colors, photos and copy."],
  [Package, "Product catalog", "Organize categories, set variant prices and track stock by size or color."],
  [Truck, "Order tracking", "Manage orders from checkout to delivery and share tracking updates."],
  [UsersRound, "Customer accounts", "Let shoppers order as guests or sign in to view their order history."],
] as const;

const examples = [
  { id: "haven", name: "Haven", desktop: haven, mobile: havenPhone },
  { id: "vista", name: "Vista", desktop: vista, mobile: vistaPhone },
  { id: "relay", name: "Relay", desktop: relay, mobile: relayPhone },
] as const;

const designs = Object.values(registry);
const benefits = {
  free: ["Cash on delivery", "Customer accounts & order tracking", "Email support"],
  basic: ["Cash on delivery", "WhatsApp ordering", "WhatsApp support"],
  premium: ["WhatsApp ordering", "Custom domain & branding removal", "Reviews, wishlists & coupons", "Phone support"],
};
type PublicPlan = {
  id: string; name: string; tier: keyof typeof benefits;
  price: number; productLimit: number; templateCount: number;
};

async function loadPlans(signal: AbortSignal): Promise<PublicPlan[]> {
  const response = await fetch(apiEndpoint("/api/billing/plans"), { signal, credentials: "omit", cache: "no-store" });
  if (!response.ok) throw new Error("Pricing unavailable");
  const { plans } = await response.json();
  if (!Array.isArray(plans) || !plans.length || !plans.every(plan =>
    plan && typeof plan.id === "string" && typeof plan.name === "string" &&
    Object.prototype.hasOwnProperty.call(benefits, plan.tier) && Number.isSafeInteger(plan.price) && plan.price >= 0 &&
    Number.isSafeInteger(plan.productLimit) && Number.isSafeInteger(plan.templateCount)
  )) throw new Error("Invalid pricing");
  return plans;
}

function Brand() {
  return <a className="tv-brand" href="#top"><img src="/techvstore.svg" width="38" height="38" alt="" />TechVStore</a>;
}

function StoreFinder() {
  const navigate = useNavigate();
  const [invalid, setInvalid] = useState(false);
  return (
    <Dialog onOpenChange={() => setInvalid(false)}>
      <DialogTrigger className="tv-find">Find a store</DialogTrigger>
      <DialogContent className="tv-modal tv-finder">
        <Store aria-hidden="true" size={28} />
        <DialogTitle>Find a store</DialogTitle>
        <DialogDescription>Enter the store code from the link your seller shared with you.</DialogDescription>
        <form onSubmit={event => {
          event.preventDefault();
          const code = String(new FormData(event.currentTarget).get("code")).trim().toLowerCase();
          if (!/^[a-z0-9-]{3,30}$/.test(code)) return setInvalid(true);
          navigate("/s/" + code);
        }}>
          <label htmlFor="store-code">Store code</label>
          <div className="tv-code">
            <span aria-hidden="true">/s/</span>
            <input id="store-code" name="code" placeholder="store-name" required maxLength={30}
              autoCapitalize="none" spellCheck={false} onChange={() => setInvalid(false)}
              aria-invalid={invalid} aria-describedby={invalid ? "code-error" : undefined} />
            <button aria-label="Open store"><ArrowRight size={19} /></button>
          </div>
          {invalid && <p id="code-error" role="alert">Use 3–30 letters, numbers or hyphens.</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="tv-header" onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
      <div className="tv-wrap">
        <Brand />
        <nav aria-label="Main" id="tv-nav" data-open={open}>
          <a onClick={() => setOpen(false)} href="#features">Features</a>
          <a onClick={() => setOpen(false)} href="#templates">Templates</a>
          <a onClick={() => setOpen(false)} href="#pricing">Pricing</a>
          <StoreFinder />
        </nav>
        <div className="tv-actions">
          <a className="tv-btn tv-login" href={signin}>Store login</a>
          <a className="tv-btn tv-solid" href={signup}>Start free <ArrowUpRight size={17} /></a>
          <button className="tv-menu" aria-controls="tv-nav" aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Templates({ plans }: { plans: PublicPlan[] }) {
  const showPricing = useRef(false);
  return (
    <section id="templates" className="tv-section tv-templates">
      <div className="tv-wrap">
        <p className="tv-kicker">Templates</p>
        <h2>Make it yours</h2>
        <p className="tv-intro">Preview a few of our {designs.length} designs. Customize yours in the store editor.</p>
        <div className="tv-examples">
          {examples.map(({ id, name, desktop, mobile }) => (
            <Dialog key={id}>
              <DialogTrigger className="tv-template" aria-label={"Preview " + name + " template"}>
                <img src={desktop} alt="" width="1248" height="780" loading="lazy" />
                <span><b>{name}</b> {registry[id].industry} <Maximize2 size={17} /></span>
              </DialogTrigger>
              <DialogContent className="tv-modal tv-preview" onCloseAutoFocus={event => {
                // Restoring focus to the preview card would scroll away from the plans.
                if (!showPricing.current) return;
                showPricing.current = false;
                event.preventDefault();
                const pricing = document.getElementById("pricing");
                pricing?.focus({ preventScroll: true });
                pricing?.scrollIntoView();
              }}>
                <DialogTitle>{name}</DialogTitle>
                <DialogDescription>
                  {registry[id].industry}
                  {plans.length > 0 && " · Available on " + plans
                    .filter(p => p.tier === "premium" || (p.tier === "basic" && registry[id].tier === "Basic"))
                    .map(p => p.name).join(", ")}
                </DialogDescription>
                <picture>
                  <source media="(max-width: 620px)" srcSet={mobile} />
                  <img src={desktop} alt={name + " example storefront"} />
                </picture>
                <DialogClose asChild>
                  <a href="#pricing" className="tv-btn tv-solid" onClick={() => { showPricing.current = true; }}>
                    View plans <ArrowRight size={17} />
                  </a>
                </DialogClose>
              </DialogContent>
            </Dialog>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pricing({ plans, failed, retry }: { plans: PublicPlan[]; failed: boolean; retry: () => void }) {
  return (
    <section id="pricing" tabIndex={-1} className="tv-section tv-wrap" aria-labelledby="tv-plans-heading">
      <p className="tv-kicker">Pricing</p>
      <h2 id="tv-plans-heading">Start free. Grow at your pace.</h2>
      <p className="tv-intro">Every store starts free. Upgrade in your dashboard whenever you’re ready.</p>
      {!plans.length && <div className="tv-pricing-state" role="status">
        {failed ? <>
          <p>We couldn’t load current prices.</p>
          <button className="tv-btn tv-outline" onClick={retry}>Retry pricing</button>
        </> : "Loading current plans…"}
      </div>}
      <div className="tv-plans">
        {plans.map(({ id, name, tier, price, productLimit, templateCount }) => (
          <article key={id} className="tv-plan" data-plan={id}>
            <h3>{name}</h3>
            <p><strong>₹{price.toLocaleString("en-IN")}</strong> / month</p>
            <ul>
              {["Up to " + productLimit.toLocaleString("en-IN") + (productLimit === 1 ? " product" : " products"),
                templateCount + (templateCount === 1 ? " storefront template" : " storefront templates"), ...benefits[tier]].map(feature =>
                <li key={feature}><Check size={17} aria-hidden="true" />{feature}</li>)}
            </ul>
            <a href={price ? billing : signup} className="tv-btn tv-solid">
              {price ? "Get started with " + name : "Start for free"} <ArrowRight size={18} />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function LandingPage() {
  // Dashboard and storefront run on different origins, so they cannot share a BroadcastChannel.
  const pricing = useQuery({
    queryKey: ["public-plans"],
    queryFn: ({ signal }) => loadPlans(signal),
    refetchOnWindowFocus: "always",
    refetchInterval: 30_000,
    retry: 2,
    gcTime: 0,
  });
  const plans = pricing.isError ? [] : pricing.data ?? [];
  useEffect(() => {
    const original = document.title;
    document.title = "TechVStore — Start your online store for free";
    const section = document.getElementById(window.location.hash.slice(1));
    if (section) section.scrollIntoView();
    return () => { document.title = original; };
  }, []);

  return (
    <div id="top" className="tv-home">
      <Header />
      <main>
        <section className="tv-hero">
          <div className="tv-wrap">
            <div className="tv-pitch">
              <h1>Build your<br />online store<br />
                <em>in minutes.<svg aria-hidden="true" viewBox="0 0 308 18" fill="none">
                  <path d="M2 15C62 -1 216 -5 305 11C308 12 308 15 304 15C209 6 103 7 5 18C2 18 0 17 2 15Z" fill="currentColor"/>
                </svg></em>
              </h1>
              <p>Design your storefront, add products, and manage orders from one simple dashboard.</p>
              <div className="tv-cta">
                <a className="tv-btn tv-solid" href={signup}>Start for free <ArrowRight size={20} /></a>
                <a className="tv-btn tv-outline" href="#pricing">View pricing <ChevronDown size={18} /></a>
              </div>
              <div className="tv-notes">
                <span><CircleCheck /> No credit card required</span>
                <span><CircleCheck /> No coding needed</span>
              </div>
            </div>
            <StoreIllustration />
          </div>
        </section>
        <section className="tv-section tv-wrap" id="features">
          <p className="tv-kicker">Features</p>
          <h2>Everything you need to sell online</h2>
          <div className="tv-features">
            {features.map(([Icon, name, text]) => (
              <article key={name}>
                <div><Icon size={24} aria-hidden="true" /></div>
                <h3>{name}</h3><p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <Templates plans={plans} />
        <Pricing plans={plans} failed={pricing.isError} retry={() => void pricing.refetch()} />
      </main>
      <footer>
        <div className="tv-wrap">
          <Brand />
          <nav aria-label="Footer">
            <StoreFinder />
            <a href={signin}>Store login</a>
            <a href="/privacy">Privacy policy</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
