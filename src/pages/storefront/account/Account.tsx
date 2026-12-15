import { useEffect } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ArrowUpRight, CheckCheck, LogOut, MapPin, Package, Truck } from "lucide-react";
import { authPage } from "@/lib/authDestination";
import { ApiError } from "@/services/api";
import { useShop } from "../Storefront";
import { OfferPreferences } from "@/premium/OfferPreferences";
import { Face } from "./AccountMenu";
import { links, useSignOut } from "./navigation";
import { date, useCustomer, useCustomerQuery, useProfile, type Overview, type Profile } from "./data";
import { AddressBook, EditProfile, Settings } from "./Forms";
import { Orders, OrderCard, Detail, Load } from "./Orders";
import "./account.css";

function Home({ person }: { person: Profile }) {
  const { root } = useShop();
  const { path } = useCustomer();
  const query = useCustomerQuery<Overview>("");
  const stats = query.data;
  if (!stats) return <Load query={query} />;
  const cards = [
    ["Total orders", stats.total, "/orders", Package],
    ["Active orders", stats.active, "/orders?status=active", Truck],
    ["Delivered", stats.delivered, "/orders?status=delivered", CheckCheck],
    ["Addresses", person.addresses.length, "/addresses", MapPin],
  ] as const;
  return (
    <>
      <header className="ca-hero">
        <div className="ca-kicker">Customer since {date(person.since)}</div>
        <h1>Welcome back{person.name ? ", " + person.name.split(" ")[0] : ""}</h1>
        <p>Manage your orders and account</p>
        <p className="ca-email">{person.email}</p>
        <Link className="ca-btn primary" to={root + "/products"}>
          Continue shopping <ArrowUpRight />
        </Link>
      </header>
      <div className="ca-stats">
        {cards.map(([label, value, to, Icon]) => (
          <Link key={label} className="ca-panel" to={path + to}>
            <div className="ca-row">
              <Icon />
              <ArrowUpRight size={16} />
            </div>
            <b>{value}</b>
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="ca-row">
        <h2>Recent orders</h2>
        {!!stats.total && (
          <Link className="ca-link" to={path + "/orders"}>
            View all orders <ArrowUpRight size={16} />
          </Link>
        )}
      </div>
      {stats.recent.length ? (
        stats.recent.map((order) => <OrderCard key={order.id} order={order} />)
      ) : (
        <div className="ca-panel ca-empty">
          <Package size={36} />
          <h2>No orders yet</h2>
          <p>Purchases made while signed in will appear here.</p>
          <Link to={root + "/products"} className="ca-btn primary">
            Browse products
          </Link>
        </div>
      )}
    </>
  );
}

export default function Account() {
  const { pathname } = useLocation();
  const { path, user } = useCustomer();
  const profile = useProfile();
  const signOut = useSignOut();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  if (!user) return <Navigate replace to={authPage("/signin", pathname)} />;
  if (profile.error instanceof ApiError && profile.error.status === 401)
    return (
      <Link className="ca-btn" to={authPage("/signin", pathname)}>
        Sign in again
      </Link>
    );
  const person = profile.data;
  if (!person) return <Load query={profile} />;
  return (
    <div className="ca">
      <aside className="ca-side ca-panel">
        <div className="ca-who">
          <Face person={person} />
          <div>
            <b>{person.name || "My account"}</b>
            <p>{person.email}</p>
          </div>
        </div>
        <nav aria-label="Account navigation">
          {links.map(([to, label, Icon], i) => (
            <NavLink key={to} aria-label={label} end={!to} to={path + to}>
              <Icon />
              {label}
              <span aria-hidden>{["Home", "Profile", "Orders", "Places", "Settings"][i]}</span>
            </NavLink>
          ))}
          <button onClick={signOut}>
            <LogOut />
            Sign out
          </button>
        </nav>
      </aside>
      <div className="ca-content" key={pathname}>
        <Routes>
          <Route index element={<Home person={person} />} />
          <Route path="profile" element={<EditProfile person={person} />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<Detail />} />
          <Route path="orders/:id/track" element={<Detail tracking />} />
          <Route path="addresses" element={<AddressBook person={person} />} />
          <Route path="settings" element={<><Settings person={person} /><OfferPreferences /></>} />
          <Route path="*" element={<Navigate replace to={path} />} />
        </Routes>
      </div>
    </div>
  );
}
