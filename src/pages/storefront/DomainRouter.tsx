import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BrowserRouter, Router, createPath, parsePath, useLocation, useNavigate, type To } from "react-router-dom";
import { customHost, shopPath } from "@/lib/domain";
import { isStartupFailure, startupReadOptions } from "@/lib/startupReads";
import { authPage } from "@/lib/authDestination";
import { checkoutQuote, request } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import CookieConsent from "@/components/CookieConsent";
import { useShop } from "./Storefront";

type Mapping = { slug: string; platform: string };
export function useMapping() {
  return useQuery({
    queryKey: ["domain", location.hostname],
    queryFn: ({signal}) => request<Mapping>("/api/domains/resolve/" + encodeURIComponent(location.hostname), {signal}),
    ...startupReadOptions, staleTime: 30000, refetchInterval: 60000,
  });
}
const browserLocation = () => ({
  pathname: location.pathname, search: location.search, hash: location.hash,
  key: history.state?.key || "initial", state: history.state?.usr,
});

// Existing templates use /s/:slug internally. Translate only the verified store's prefix
// at the browser boundary, including history, anchor hrefs, search and back/forward.
function StoreRouter({ children, slug }: { children: ReactNode; slug: string }) {
  const root = "/s/" + slug;
  const [current, update] = useState(browserLocation);
  useEffect(() => {
    const pop = () => {
      const clean = shopPath(location.pathname, root);
      if (clean !== location.pathname) history.replaceState(history.state, "", clean + location.search + location.hash);
      update(browserLocation());
    };
    pop();
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [root]);
  const navigator = useMemo(() => {
    function createHref(to: To) {
      const path = typeof to === "string" ? parsePath(to) : to;
      const pathname = shopPath(path.pathname || "/", root);
      const search = pathname === "/signin" && path.search?.startsWith("?returnTo=" + root + "/")
        ? "?returnTo=" + path.search.slice(("?returnTo=" + root).length) : path.search;
      return createPath({ ...path, search, pathname: "/" + pathname.replace(/^[/\\]+/, "") });
    }
    const move = (method: "pushState" | "replaceState") => (to: To, state?: unknown) => {
      history[method]({ usr: state, key: crypto.randomUUID() }, "", createHref(to));
      update(browserLocation());
    };
    return { createHref, push: move("pushState"), replace: move("replaceState"), go: (n: number) => history.go(n) };
  }, [root]);
  const clean = shopPath(current.pathname, root);
  const pathname = clean === "/" ? root : root + clean;
  return <Router location={{...current, pathname}} navigator={navigator}>{children}</Router>;
}
function Resolve({ children }: { children: ReactNode }) {
  const q = useMapping();
  if (q.isError) return <main className="p-10 text-center">
    <h1 className="font-bold text-xl">This store address is unavailable</h1>
    <p>{isStartupFailure(q.error) ? "Check your connection and try again." : "The seller may still be connecting this domain."}</p>
    <button className="mt-3 underline" onClick={() => void q.refetch()}>Try again</button>
  </main>;
  if (!q.data) return <p role="status" className="p-10">
    {q.isPaused ? "You’re offline. We’ll check again when you reconnect."
      : q.failureCount ? "Reconnecting to the store…" : "Checking store address…"}
  </p>;
  return <StoreRouter key={q.data.slug} slug={q.data.slug}>{children}</StoreRouter>;
}
export default function SiteRouter({ children }: { children: ReactNode }) {
  const content = <CookieConsent>{children}</CookieConsent>;
  return customHost ? <Resolve>{content}</Resolve> :
    <BrowserRouter {...{ useTransitions: false }}>{content}</BrowserRouter>;
}

// Keep passwords, Google sign-in and account sessions on the trusted platform.
// Only product selections travel in the fragment. Never send address fields or tokens.
export function PlatformSignIn() {
  const { root, basket } = useShop();
  const { data } = useMapping();
  const { search, pathname } = useLocation();
  const requested = new URLSearchParams(search).get("returnTo");
  const via = requested === "/checkout?via=whatsapp" || requested === root + "/checkout?via=whatsapp" ? "?via=whatsapp" : "";
  const checkout = (requested === "/checkout"+via || requested === root + "/checkout"+via) && basket.lines.length > 0;
  const account = requested === "/account/wishlist" || requested === root + "/account/wishlist" ? root + "/account/wishlist" :
    pathname.startsWith(root + "/account") ? pathname : root + "/account";
  useEffect(() => {
    if (!data) return;
    const dest = new URL(checkout ? root + "/continue-checkout" + via : authPage("/signin", account), data.platform);
    if (checkout) dest.hash = encodeURIComponent(JSON.stringify(basket.lines.map(
      ({ productId, size, color, quantity }) => ({ productId, size, color, quantity }))));
    window.location.replace(dest.href);
  }, [data, checkout, account, root, basket.lines, via]);
  return <p>Opening secure account access…</p>;
}

export function ContinueCheckout() {
  const { store, basket, mergeItems, root } = useShop();
  const { user } = useAuth();
  const navigate = useNavigate();
  const checkout = root + "/checkout" + (useLocation().search === "?via=whatsapp" ? "?via=whatsapp" : "");
  const [fragment] = useState(() => location.hash.slice(1));
  const q = useQuery({
    queryKey: ["transfer", store.id, fragment], retry: false, gcTime: 0,
    queryFn: ({ signal }) => checkoutQuote(store.slug, JSON.parse(decodeURIComponent(fragment)), signal),
  });
  if (q.isError || !fragment) return <p>Unable to transfer this cart. Return to the store to check availability.</p>;
  if (!q.data) return <p>Checking your cart…</p>;
  const quote = q.data;
  return <section className="p-8 space-y-4">
    <h1>Continue checkout with {store.name}</h1>
    <p>Review these items before adding them to your {basket.lines.length ? "existing " : ""}cart.</p>
    {quote.items.map((item, i) => <p key={i}>{item.name} {item.color} {item.size} × {item.quantity}</p>)}
    <button className="sf-button" onClick={() => {
      mergeItems(quote.items);
      navigate(user ? checkout : authPage("/signin", checkout), {replace: true});
    }}>Add items and continue</button>
  </section>;
}
