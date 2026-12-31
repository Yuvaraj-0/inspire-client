import { toast } from "sonner";
import { matchesOptions, displayLimit } from "./catalog";
import { Refinements } from "./Refinements";
import { Notices } from "@/platform/Notices";
import { Extras, WishLink } from "@/premium/Wishlist";
import { createContext, useContext, useEffect, useState } from "react";
import { customHost, customStoreUrl } from "@/lib/domain";
import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { isStartupFailure, startupReadOptions } from "@/lib/startupReads";
import { Outlet, useParams, useSearchParams, useLocation } from "react-router-dom";
import { ProductOptions } from "./ProductPage";
import { StoreCart } from "./CartCheckout";
import { useDesign } from "@/components/storefront/templates/types";
import { minimum } from "@/components/storefront/templates/presentation";
import { AccountMenu } from "./account/AccountMenu";
import { LoadingDesign, ProductGrid, StoreHome, StoreFrame } from "./Theme";
import { Button } from "@/components/ui/button";
import {
  getStorefront,
  type ApiProduct,
  type PublicStore,
  type PublicWebsite,
  type StoreLine,
} from "@/services/api";

export { money } from "@/components/storefront/templates/presentation";
export const lineKey = (line: Omit<StoreLine, "quantity">) =>
  JSON.stringify([line.productId, line.color, line.size,...(line.designId?[line.designId]:[])]);
export interface CartLine extends StoreLine {
  name: string;
  price: number;
}
interface Basket {
  requestId: string;
  lines: CartLine[];
}
const fresh = (lines: CartLine[]): Basket => ({ requestId: crypto.randomUUID(), lines });
function readBasket(key: string): Basket {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null");
    if (
      typeof value?.requestId === "string" &&
      Array.isArray(value.lines) &&
      value.lines.every(
        (line: CartLine) =>
          line &&
          typeof line.productId === "string" &&
          typeof line.name === "string" &&
          Number.isFinite(line.price) &&
          Number.isSafeInteger(line.quantity) &&
          line.quantity > 0,
      )
    )
      return value;
  } catch {
    /* Invalid stored carts start empty. */
  }
  return fresh([]);
}

interface Shop {
  store: PublicStore;
  website: PublicWebsite;
  products: ApiProduct[];
  root: string;
  basket: Basket;
  setQuantity: (line: Omit<CartLine, "quantity">, quantity: number) => void;
  replaceDesign:(previous:CartLine,next:CartLine)=>void;
  mergeItems: (items: CartLine[]) => void;
  clear: (requestId: string) => void;
}
const ShopContext = createContext<Shop | null>(null);
export const ShopProvider = ShopContext.Provider;
export function useShop() {
  const shop = useContext(ShopContext);
  if (!shop) throw new Error("Store context is required");
  return shop;
}

function ShopShell({ store, products, website }: Pick<Shop, "store" | "products" | "website">) {
  const storageKey = "public-store-cart:" + store.id;
  const [basket, setBasket] = useState(() => readBasket(storageKey));
  const root = "/s/" + store.slug;
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  // Decide once per store entry. Do not move an existing cart across origins or
  // interrupt an in-progress order when its basket is cleared.
  const [destination] = useState(() => {
    if (customHost || basket.lines.length || !website.features?.premiumTools) return null;
    if (user && /\/(?:cart|checkout)\/?$/.test(pathname)) return null;
    return customStoreUrl(website.customDomain, store.slug, pathname, search);
  });
  useEffect(() => {
    if (destination) window.location.replace(destination);
  }, [destination]);
  if (destination)
    return (
      <main role="status" className="p-8">
        Opening {store.name}…
      </main>
    );
  function commit(lines: CartLine[]) {
    const next = fresh(lines);
    localStorage.setItem(storageKey, JSON.stringify(next));
    setBasket(next);
  }
  function replaceDesign(previous:CartLine,next:CartLine){
    const stored=readBasket(storageKey);
    if(stored.requestId!==basket.requestId)throw Error("This cart changed in another tab. Refresh it first.");
    commit(stored.lines.map(item=>lineKey(item)===lineKey(previous)?next:item));
  }
  function setQuantity(line: Omit<CartLine, "quantity">, quantity: number) {
    if(line.designId||basket.lines.some(l=>l.designId)){
      const current=readBasket(storageKey);
      if((basket.lines.length||current.lines.length)&&current.requestId!==basket.requestId){
        setBasket(current);toast.error("Your cart changed in another tab. Review it before continuing.");return;
      }
    }
    const others = basket.lines.filter((item) => lineKey(item) !== lineKey(line));
    commit(quantity > 0 ? [...others, { ...line, quantity }] : others);
  }
  function mergeItems(items: CartLine[]) {
    const merged = new Map(readBasket(storageKey).lines.map((line) => [lineKey(line), line]));
    for (const item of items) {
      const key = lineKey(item);
      merged.set(key, { ...item, quantity: item.quantity + (merged.get(key)?.quantity || 0) });
    }
    commit([...merged.values()]);
  }
  function clear(requestId: string) {
    const stored = readBasket(storageKey);
    if (stored.requestId === requestId) commit([]);
    else setBasket(stored);
  }
  return (
    <ShopContext.Provider value={{ store, website, products, root, basket, setQuantity, replaceDesign, mergeItems, clear }}>
      <Extras>
        <StoreFrame
          products={products}
          cart={<StoreCart compact />}
          quickView={({ product, color }) => (
            <ProductOptions key={product.id} product={product} start={color} compact />
          )}
          account={
            <>
              <WishLink />
              <AccountMenu />
            </>
          }
          store={store}
          website={website}
          count={basket.lines.reduce((n, l) => n + l.quantity, 0)}
        >
          <Notices slug={store.slug} />
          <Outlet />
        </StoreFrame>
      </Extras>
    </ShopContext.Provider>
  );
}

export default function Storefront() {
  const { slug = "" } = useParams();
  const query = useQuery({
    queryKey: ["public-store", slug],
    queryFn: ({ signal }) => getStorefront(slug, signal),
    ...startupReadOptions,
    gcTime: 0,
  });
  if (query.isError && (!query.data || !isStartupFailure(query.error)))
    return (
      <main className="p-8 space-y-4">
        <p role="alert">{isStartupFailure(query.error) || !(query.error instanceof Error)
          ? "We couldn’t reach the store. Check your connection and try again."
          : query.error.message}</p>
        <Button variant="outline" onClick={() => query.refetch()}>
          Retry
        </Button>
      </main>
    );
  if (!query.data)
    return (
      <main role="status" className="p-8 flex items-center gap-3">
        <span aria-hidden="true" className="size-5 rounded-full border-2 border-current border-t-transparent motion-safe:animate-spin" />
        {query.isPaused ? "You’re offline. The store will load when you reconnect."
          : query.failureCount ? "Connecting to the store… We’ll retry automatically."
          : "Loading store…"}
      </main>
    );
  return <ShopShell key={query.data.store.id} {...query.data} />;
}

export function Catalog() {
  return <StoreHome {...useShop()} />;
}

export function AllProducts() {
  const shop = useShop();
  const { products, root } = shop;
  const labels = shop.website.labels;
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const category = params.get("category")?.trim().toLowerCase() || "";
  const visible = products.filter(
    (p) =>
      matchesOptions(p, params, shop.website.ratings) &&
      (!category || p.category.toLowerCase() === category) &&
      [p.name, p.category, p.description].some((field) =>
        field?.toLowerCase().includes(search.trim().toLowerCase()),
      ),
  );
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("limit");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const { layout } = useDesign();
  const order = params.get("sort") || "new";
  if (order === "up" || order === "down")
    visible.sort((a, b) => (minimum(a) - minimum(b)) * (order === "up" ? 1 : -1));
  if (order === "name") visible.sort((a, b) => a.name.localeCompare(b.name));
  if (!layout) return <LoadingDesign id={shop.website.template.id} message="Loading catalog…" />;
  const categories = [...new Set(products.map((p) => p.category))];
  const { Listing } = layout;
  return (
    <section className="sf-section sf-catalog">
      <Listing
        shop={shop}
        heading={
          <div className="sf-row">
            <div><h1 data-copy="catalogTitle">{labels?.catalogTitle || "All products"}</h1>
              {labels?.catalogIntro && <p className="sf-page-note" data-copy="catalogIntro">{labels.catalogIntro}</p>}</div>
            <span>
              {visible.length} {visible.length === 1 ? "product" : "products"}
            </span>
          </div>
        }
        query={
          <input
            type="search"
            data-copy="search" placeholder={labels?.search || "Search products"}
            aria-label="Search products"
            value={search}
            autoFocus={params.has("search")}
            onChange={(e) => change("search", e.target.value)}
          />
        }
        select={
          <select data-copy="allCategories" aria-label="Category" value={category} onChange={(e) => change("category", e.target.value)}>
            <option value="">{labels?.allCategories || "All categories"}</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        }
        tabs={
          !!categories.length && (
            <div className="sf-list-tabs" role="group" aria-label="Categories">
              {["", ...categories].map((c) => (
                <button data-copy={c?undefined:"allCategories"} key={c} aria-pressed={category === c} onClick={() => change("category", c)}>
                  {c || labels?.allCategories || "All categories"}
                </button>
              ))}
            </div>
          )
        }
        sort={
          <select aria-label="Sort by" value={order} onChange={(e) => change("sort", e.target.value)}>
            <option value="new">Newest first</option>
            <option value="up">Lowest price</option>
            <option value="down">Highest price</option>
            <option value="name">Name A–Z</option>
          </select>
        }
        results={
          <Refinements products={products} ratings={shop.website.ratings} count={visible.length}>
            {visible.length ? (
              <ProductGrid root={root} products={visible.slice(0, displayLimit(params))} />
            ) : (
              <div className="sf-empty">
                <p data-copy={products.length ? "noResults":"emptyCatalog"}>{products.length ? labels?.noResults || "No matching products." : labels?.emptyCatalog || "No products are available yet."}</p>
                {(search || category) && <button onClick={() => setParams({})}>Clear filters</button>}
              </div>
            )}
          </Refinements>
        }
      />
    </section>
  );
}

export { StoreDetails } from "./Information";
