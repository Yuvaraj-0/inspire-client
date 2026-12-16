import { useContext, useState, useEffect, type ReactNode } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { customHost } from "@/lib/domain";
import { useAuth } from "@/context/AuthContext";
import { useShop, money } from "@/pages/storefront/Storefront";
import { getStorefrontProduct, request } from "@/services/api";
import { base, useAction, useData } from "./api";
import { Context } from "./wishContext";
function saved(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(list)
      ? list.filter((v) => typeof v === "string" && /^[a-f0-9]{24}$/.test(v)).slice(0, 500)
      : [];
  } catch {
    return [];
  }
}
export function Extras({ children }: { children: ReactNode }) {
  const { store, website } = useShop();
  const { user, loading } = useAuth();
  const key = "wishes:" + store.id;
  const [guest, set] = useState(() => saved(key));
  const enabled = !!website.features?.premiumTools;
  const q = useData<string[]>("/wishlist", store.slug, enabled && !!user);
  const { refetch } = q;
  const { send, busy } = useAction(store.slug);
  useEffect(() => {
    if (!enabled || !user || !guest.length) return;
    let active = true;
    request(base(store.slug) + "/wishlist", {
      method: "POST",
      body: JSON.stringify({ products: guest, merge: true }),
    })
      .then(() => {
        if (active) {
          localStorage.removeItem(key);
          set([]);
          void refetch();
        }
      })
      .catch(() => {
        if (active) toast.error("Could not merge saved items. Refresh to retry.");
      });
    return () => {
      active = false;
    };
  }, [enabled, user, guest, key, store.slug, refetch]);
  const list = user ? q.data || [] : guest;
  function toggle(id: string) {
    if (loading || busy) return;
    if (user) {
      void (list.includes(id)
        ? send("/wishlist/" + id, {}, "DELETE", "Removed")
        : send("/wishlist", { products: [id] }));
      return;
    }
    const next = list.includes(id) ? list.filter((v) => v !== id) : [...list, id];
    localStorage.setItem(key, JSON.stringify(next));
    set(next);
  }
  return (
    <Context.Provider value={enabled ? { list, toggle, ratings: website.ratings } : null}>
      {children}
    </Context.Provider>
  );
}
export function HeartButton({ id }: { id: string }) {
  const ctx = useContext(Context);
  if (!ctx) return null;
  const active = ctx.list.includes(id);
  return (
    <button
      className="px-heart"
      aria-pressed={active}
      aria-label={active ? "Remove from wishlist" : "Save to wishlist"}
      onClick={() => ctx.toggle(id)}
    >
      <Heart size={17} fill={active ? "currentColor" : "none"} />
    </button>
  );
}
export function RatingLabel({ id }: { id: string }) {
  const rating = useContext(Context)?.ratings?.[id];
  return rating ? (
    <small>
      ★ {rating.average.toFixed(1)} ({rating.count})
    </small>
  ) : null;
}
export function WishLink() {
  const { root } = useShop();
  const ctx = useContext(Context);
  return ctx ? (
    <Link className="px-wish" to={root + "/account/wishlist"} aria-label={"Wishlist (" + ctx.list.length + ")"}>
      <Heart size={17} />
      {ctx.list.length}
    </Link>
  ) : null;
}
export function Wishlist() {
  const ctx = useContext(Context);
  const { store, root, products, mergeItems } = useShop();
  const { user } = useAuth();
  async function move(id: string) {
    try {
      const p = await getStorefrontProduct(store.slug, id, new AbortController().signal);
      if (p.variants.length) throw Error("Choose a size from the product page");
      mergeItems([{ productId: id, name: p.name, color: "", size: "", price: p.basePrice, quantity: 1 }]);
      ctx?.toggle(id);
      toast.success("Moved to cart");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <section className="px-shop px-box">
      <h1>Wishlist ({ctx?.list.length || 0})</h1>
      {!ctx ? (
        <p>Wishlist unavailable for this store.</p>
      ) : (
        <>
          {!user && (customHost
            ? <p>Your wishlist is saved in this browser for this store.</p>
            : <Link to={"/signin?returnTo=" + root + "/account/wishlist"}>Sign in to sync your wishlist</Link>
          )}
          {!ctx.list.length && <p>Tap a heart to save a product here.</p>}
          {ctx.list.map((id) => {
            const p = products.find((p) => p.id === id),
              sizes = p?.variants.flatMap((v) => v.sizes).filter((s) => s.stock);
            const available = p && (!p.variants.length || sizes?.length);
            return (
              <div key={id} className="px-row">
                <HeartButton id={id} />
                {p?.name || "Removed product"} ·{" "}
                {available
                  ? money(sizes?.length ? Math.min(...sizes.map((s) => s.price)) : p.basePrice)
                  : "Unavailable"}
                {!!available &&
                  (p.variants.length ? (
                    <Link to={root + "/products/" + id + "?move=1"}>Choose options</Link>
                  ) : (
                    <button onClick={() => move(id)}>Move to cart</button>
                  ))}
              </div>
            );
          })}
        </>
      )}
      <Link to={root + "/products"}>Continue shopping</Link>
    </section>
  );
}
