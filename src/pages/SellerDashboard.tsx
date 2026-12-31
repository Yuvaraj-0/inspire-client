import { SellerAppPanel, SellerWebApp } from "@/components/seller/pwa/SellerWebApp";
import { SellerHelpProvider, SellerHelpSetting } from "@/components/seller/guide/HelpPreference";
import {Fragment} from 'react';
import {Users,Star,Megaphone,ChartColumn,Sparkles,Wallet} from 'lucide-react';
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Copy, CreditCard, ExternalLink, Globe2, LayoutDashboard, LogOut, Package, Paintbrush, PanelLeft, Settings, ShoppingBag, Store } from "lucide-react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import StoreForm from "@/components/seller/StoreForm";
import { EmptyState, PageTitle, StatusBadge, UsageBar } from "@/components/seller/DashboardUI";
import { Notices } from "@/platform/Notices";
import SellerSupport from "@/components/seller/SellerSupport";
import PageGuide from "@/components/seller/guide/PageGuide";
import { Checklist, FirstSteps } from "@/components/seller/guide/Guide";
import { amount, useOverview, useSellerData } from "@/components/seller/sellerData";
import { authDestination, authPage } from "@/lib/authDestination";
import { storeUrl } from "@/lib/domain";
import { ApiError, getMyStore, type StoreSettings } from "@/services/api";
import "@/components/seller/dashboard.css";

async function loadStore(signal: AbortSignal) {
  try { return await getMyStore(signal); }
  catch (err) {
    if (err instanceof ApiError && err.status === 404 && err.message === "Store not found") return null;
    throw err;
  }
}
type SettingsContext = { store: StoreSettings; saved: (s: StoreSettings) => void };

function CustomDomainLink() {
  const { store } = useOutletContext<SettingsContext>();
  if (!store.canConnectDomain) return null;
  return <Link to="/dashboard/settings/domain" className="sd-panel sd-pad sd-link">
    <Globe2 size={17}/> {store.customDomain ? "Manage custom domain" : "Connect custom domain"} <ArrowRight size={16}/>
  </Link>;
}

export function SellerSettings() {
  const { store, saved } = useOutletContext<SettingsContext>();
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  return <section>
    <PageGuide name="settings"/>
    <PageTitle title="Store settings" subtitle="Manage your store identity, public link and contact number."/>
    <SellerAppPanel settings/>
    <SellerHelpSetting/>
    <div className="sd-columns">
      <div className="sd-panel sd-pad" onInput={() => setNotice("")}>
        <h3 className="sd-subtitle"><Store size={19}/> Store details</h3>
        <StoreForm key={store.slug} store={store} onCancel={() => navigate("/dashboard")}
          onSaved={s => { saved(s); setNotice("Settings saved"); }} />
        {notice && <p className="sd-success" role="status"><Check size={16}/>{notice}</p>}
      </div>
      <aside className="sd-stack">
        <CustomDomainLink/>
        <Link to="/dashboard/website" className="sd-promo">
          <Paintbrush size={24}/><h3>Storefront style</h3>
          <p>Customize your template, colors, fonts and homepage banner.</p>
          <span>Open editor <ArrowRight size={16}/></span>
        </Link>
        <div className="sd-panel sd-pad">
          <h3 className="sd-subtitle"><Globe2 size={19}/>Public store</h3>
          <a className="sd-link" href={storeUrl(store)} target="_blank" rel="noreferrer">{store.customDomain || "/s/" + store.slug} <ArrowUpRight size={15}/></a>
          <p className="sd-hint mt-3">{store.customDomain ? "Changing the store slug keeps this domain." : "Changing the slug changes your store link."}</p>
        </div>
      </aside>
    </div>
  </section>;
}

export function Overview() {
  const { store } = useOutletContext<SettingsContext>();
  const q = useOverview(true);
  if (q.isError && !q.data) return <><PageGuide name="overview"/><p role="alert">Could not load overview. <Button onClick={() => q.refetch()}>Retry</Button></p></>;
  if (!q.data) return <p role="status">Loading overview…</p>;
  const { productCount, limit, orderCount, recentOrders, plan } = q.data;
  return <section>
    <PageGuide name="overview"/>
    <PageTitle title="Overview" subtitle="Your catalog, plan and latest orders at a glance.">
      <Button asChild>{limit !== null && productCount >= limit ? <Link to="/dashboard/billing">View plans</Link> :
        <Link to="/dashboard/products?new=1"><Package/>Add a product</Link>}</Button>
    </PageTitle>
    <SellerAppPanel/>
    <Checklist url={storeUrl(store)}/>
    <div className="sd-metrics">
      <Link className="sd-panel sd-metric" to="/dashboard/products">
        <span><Package/>Catalog <ArrowUpRight/></span>
        <strong>{productCount} {limit === null ? "listed · Unlimited products" : `of ${limit} products`}</strong>
        {limit !== null && <UsageBar count={productCount} limit={limit}/>}
      </Link>
      <Link className="sd-panel sd-metric" to="/dashboard/orders">
        <span><ShoppingBag/>Total orders<ArrowUpRight/></span>
        <strong>{orderCount}</strong><small>All time</small>
      </Link>
      <Link className="sd-panel sd-metric" to="/dashboard/billing">
        <span><CreditCard/>Subscription<ArrowUpRight/></span>
        <strong className="capitalize">{q.data.planName || plan} plan</strong><small>Manage billing</small>
      </Link>
    </div>
    <div className="sd-columns">
      <div className="sd-panel">
        <div className="sd-bar"><h3>Recent orders</h3><Link className="sd-link" to="/dashboard/orders">View orders <ArrowRight size={16}/></Link></div>
        {!recentOrders.length && <EmptyState icon={ShoppingBag} title="No orders yet."><p>New orders will appear here.</p></EmptyState>}
        {recentOrders.map(o => <Link className="sd-recent" key={o.id} to={"/dashboard/orders?order=" + o.id}>
          <span>#{o.id.slice(-8)}<small>{new Date(o.createdAt).toLocaleDateString()}</small></span>
          <StatusBadge status={o.status}/><b>{amount(o.totalAmount)}</b><ChevronRight size={16}/>
        </Link>)}
      </div>
      <aside className="sd-stack">
        <CustomDomainLink/>
        <Link to="/dashboard/website" className="sd-promo">
        <Paintbrush size={26}/><h3>Make it yours</h3>
        <p>Choose a template, update your banner and preview your storefront.</p><span>Customize website <ArrowRight size={16}/></span>
      </Link>
      </aside>
    </div>
  </section>;
}

const navigation = [
  ["Overview", LayoutDashboard], ["Products", Package], ["Orders", ShoppingBag],
  ["Customers",Users],["Website", Globe2],["Payments",Wallet],["Marketing",Megaphone],["Reviews",Star],["Analytics",ChartColumn],["AI Studio",Sparkles], ["Settings", Settings], ["Billing", CreditCard],
] as const;

function Workspace({ id, email, logout, mobileChrome }: { id: string; email: string; logout: () => void; mobileChrome?: React.ReactElement }) {
  const { pathname } = useLocation();
  const q = useSellerData("store", loadStore);
  const cache = useQueryClient();
  const [copied, setCopied] = useState("");
  const [brokenLogo, setBrokenLogo] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const store = q.data;
  const url = store ? storeUrl(store) : "";
  const page = pathname.split("/")[2] || "overview";
  useEffect(() => { window.scrollTo(0,0); }, [pathname]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 3500);
    return () => clearTimeout(timer);
  }, [copied]);
  function saved(updated: StoreSettings) {
    cache.setQueryData(["seller", id, "store"], updated);
    setCopied("");
  }
  return <div className="sd-shell" data-compact={collapsed}>
    <aside className="sd-rail">
      <div className="sd-identity">
        {store?.logo && store.logo !== brokenLogo ?
          <img className="h-10 w-10 shrink-0 rounded-lg object-contain" src={store.logo} alt="" onError={()=>setBrokenLogo(store.logo)}/> :
          <img src="/techvstore.svg" className="h-10 w-10 shrink-0" alt="TechVStore"/>}
        <div><h1 title={store?.name}>{store?.name || "Your store"}</h1><span>Seller dashboard</span></div>
      </div>
      {store && <nav className="px-nav" aria-label="Seller navigation">
        {navigation.map(([label,Icon],i) => <Fragment key={label}>{[0,4,6,10].includes(i)&&<span className="px-group">{i===0?'Main':i===4?'Sales channels':i===6?'Growth':'Management'}</span>}<NavLink key={label} end aria-label={label} title={label}
          to={"/dashboard"+(i ? "/"+(label==="AI Studio"?"ai":label.toLowerCase()) : "")}>
          <Icon size={19}/><span>{label}</span>
        </NavLink></Fragment>)}
      </nav>}
      <div className="sd-account">
        {store && mobileChrome}
        <span aria-hidden>{email.slice(0,1).toUpperCase()}</span>
        <div title={email}><small>Signed in as</small><p>{email}</p></div>
        <button title="Sign out" aria-label="Sign out" onClick={logout}><LogOut size={18}/></button>
      </div>
    </aside>
    <div className="sd-work">
      {store && <header className="sd-top">
        <button className="sd-toggle" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
          <PanelLeft size={19}/>
        </button>
        <span className="sd-crumb">Store admin <ChevronRight size={15}/> <b className="capitalize">{page}</b></span>
        <div className="sd-share">
          <SellerSupport key={store.slug} slug={store.slug}/>
          {copied && <span role="status">{copied}</span>}
          <Button variant="outline" aria-label="Copy store URL" title="Copy store URL" onClick={async()=>{
            try { await navigator.clipboard.writeText(url); setCopied("Store URL copied"); } catch { setCopied(url); }
          }}>{copied === "Store URL copied" ? <Check/> : <Copy/>}<span>Copy store URL</span></Button>
          <Button variant="outline" asChild><a href={url} target="_blank" rel="noreferrer">Open storefront<ExternalLink/></a></Button>
        </div>
      </header>}
      <main className="sd-content" data-page={page}>
        {store && <Notices/>}
        {q.isError && store === undefined ? <div role="alert">Could not load your store settings. <Button onClick={()=>q.refetch()}>Retry</Button></div>
          : store === undefined ? <p role="status">Loading store settings…</p>
          : store === null ? <section className="sd-panel sd-pad mx-auto max-w-xl">
              <PageGuide name="create"/>
              <PageTitle title="Create your store" subtitle="Choose a name and a shareable store link."/>
              <FirstSteps/>
              <StoreForm store={null} onSaved={saved} onCancel={()=>{}} /></section>
          : <SellerWebApp owner={id}><Outlet context={{store,saved} satisfies SettingsContext} /></SellerWebApp>}
      </main>
    </div>
  </div>;
}

export default function SellerDashboard({ mobileChrome }: { mobileChrome?: React.ReactElement }) {
  const { user, token, loading, logout } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return <p role="status">Loading account…</p>;
  const target = search && authDestination(pathname + search) !== "/" ? pathname + search : pathname.replace(/\/$/, "");
  if (!user || !token) return <Navigate to={authPage("/signin", target)} replace />;
  return <SellerHelpProvider key={user.id}><Workspace id={user.id} email={user.email} logout={logout} mobileChrome={mobileChrome} /></SellerHelpProvider>;
}
