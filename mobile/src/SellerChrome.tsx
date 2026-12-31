import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Bell, ChartColumn, ChevronRight, CreditCard, Globe2, House, LayoutGrid, Megaphone, Package,
  Settings, ShoppingBag, Sparkles, Star, Users, Wallet, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { amount } from "@/components/seller/sellerData";
import { useAuth } from "@/context/AuthContext";
import { useOrderAlerts, type Alert } from "./useOrderAlerts";

const tabs = [
  ["Home", "", House], ["Products", "/products", Package],
  ["Orders", "/orders", ShoppingBag], ["Website", "/website", Globe2],
] as const;
const tools = [
  ["Customers", "customers", Users], ["Payments", "payments", Wallet],
  ["Marketing", "marketing/campaigns", Megaphone], ["Reviews", "reviews", Star],
  ["Analytics", "analytics", ChartColumn], ["AI Studio", "ai", Sparkles],
  ["Settings", "settings", Settings], ["Billing", "billing", CreditCard],
] as const;

export function SellerChrome() {
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const [panel, setPanel] = useState<"alerts" | "more" | null>(null);
  const { inbox, error, refresh, banner, dismiss, markRead, reading } = useOrderAlerts(user.id);
  const unread = inbox?.unread || 0;
  const more = !tabs.some(([, path]) => pathname === "/dashboard" + path);
  const badge = unread > 0 && <b aria-hidden="true" className="phone-badge">{unread > 99 ? "99+" : unread}</b>;
  useEffect(() => { setPanel(null); }, [pathname, search]);
  function open(order: Alert) {
    dismiss();
    setPanel(null);
    if (order.unread) void markRead(order.id);
  }
  return <>
    <button type="button" className="phone-bell" aria-label={`Order alerts, ${unread} unread`}
      onClick={() => { dismiss(); setPanel("alerts"); refresh(); }}>
      <Bell size={21}/>{badge}{error && <span aria-label="Reconnecting" className="phone-warning"/>}
    </button>
    {createPortal(<>
      <nav className="phone-tabs" aria-label="Store sections">
        {tabs.map(([label, path, Icon]) =>
          <NavLink key={label} end to={"/dashboard" + path}>
            <span><Icon size={21}/>{label === "Orders" && badge}</span>{label}
          </NavLink>)}
        <button aria-expanded={panel === "more"} data-current={more} onClick={() => setPanel("more")}>
          <span><LayoutGrid size={21}/></span>More
        </button>
      </nav>
      {banner && !panel && <div className="phone-banner" role="status">
        <Link state={{fromAlert:true}} to={"/dashboard/orders?order=" + banner.id} onClick={event => { if (!event.defaultPrevented) open(banner); }}>
          <ShoppingBag size={23}/>
          <span><strong>{banner.test ? "New test order" : "New order"} · {amount(banner.amount)}</strong>
            <small>#{banner.id.slice(-8)} · View order</small></span>
        </Link>
        <button aria-label="Dismiss order alert" onClick={dismiss}><X size={18}/></button>
      </div>}
    </>, document.body)}
    <Sheet open={!!panel} onOpenChange={show => { if (!show) setPanel(null); }}>
      <SheetContent side="bottom" className="phone-sheet">
        {panel === "more" ? <>
          <SheetTitle>More tools</SheetTitle>
          <SheetDescription>{user.email}</SheetDescription>
          <div className="phone-tools">
            {tools.map(([title,path,Icon]) => <Link key={title} to={"/dashboard/" + path} onClick={() => setPanel(null)}>
              <Icon size={20}/>{title}
            </Link>)}
          </div>
        </> : <>
          <SheetTitle>Order alerts</SheetTitle>
          <SheetDescription>Live while you use the app. Missed orders appear when you return.</SheetDescription>
          {error && <button className="phone-retry" onClick={refresh}>Reconnecting to orders · Retry now</button>}
          {!inbox && !error && <p role="status">Checking for orders…</p>}
          {inbox && <div className="phone-inbox">
            <div><strong>{unread ? unread + " unread" : "You’re caught up"}</strong>
              {unread > 0 && <button disabled={reading} onClick={() => void markRead()}>Mark all as read</button>}</div>
            {!inbox.orders.length && <p>Your first order will appear here.</p>}
            {inbox.orders.map(order => <Link key={order.id} state={{fromAlert:true}} to={"/dashboard/orders?order=" + order.id}
              onClick={event => { if (!event.defaultPrevented) open(order); }} data-unread={order.unread}>
              <span><strong>{order.test ? "Test order" : "Order"} #{order.id.slice(-8)}</strong>
                <small>{new Date(order.createdAt).toLocaleString([], {month:"short", day:"numeric", hour:"numeric", minute:"2-digit"})}</small></span>
              <b>{amount(order.amount)}</b><ChevronRight size={16}/>
            </Link>)}
          </div>}
          <Link className="phone-all" to="/dashboard/orders" onClick={() => setPanel(null)}>View all orders <ChevronRight size={17}/></Link>
        </>}
      </SheetContent>
    </Sheet>
  </>;
}
