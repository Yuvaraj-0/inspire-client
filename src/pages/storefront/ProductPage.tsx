import {ItemPolicy} from "@/returns/policy";
import { useDesign } from "@/components/storefront/templates/types";
import { useCookiePreferences } from "@/context/cookiePreferences";
import { useMoveWish } from "@/premium/wishContext";
import { HeartButton } from "@/premium/Wishlist";
import { Reviews } from "@/premium/Reviews";
import { ProductGallery } from "@/components/storefront/templates/ProductGallery";
import { ProductGrid, LoadingDesign } from "./Theme";
import { toast } from "sonner";
import { Share2 } from "lucide-react";
import {Designer,type EditorHandle} from "@/designs/Designer";
import {draftPath} from "@/designs/model";
import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { getStorefrontProduct, type ApiProduct } from "@/services/api";
import { useShop, lineKey, money } from "./Storefront";

export function ProductOptions({
  product,
  compact = false,
  start,
}: {
  product: ApiProduct;
  compact?: boolean;
  start?: string;
}) {
  const { layout } = useDesign();
  const { root, basket, setQuantity, website, store } = useShop();
  const labels = website.labels;
  const navigate = useNavigate();
  const moved = useMoveWish(product.id);
  const firstColor =
    product.variants.find((v) => v.color === start && v.sizes.some((s) => s.stock >= 1)) ||
    product.variants.find((v) => v.sizes.some((s) => s.stock >= 1)) ||
    product.variants[0];
  const [color, setColor] = useState(firstColor?.color || "");
  const variant = product.variants.find((v) => v.color === color);
  const [size, setSize] = useState(variant?.sizes.find((s) => s.stock >= 1)?.size || "");
  const selected = variant?.sizes.find((s) => s.size === size);
  const line = {
    productId: product.id,
    color,
    size,
    name: product.name,
    price: selected?.price ?? product.basePrice,
  };
  const [units, setUnits] = useState(1);
  const config=product.personalization;
  const [choice,pick]=useState("");
  const customize=config&&(config.mode==="required"||(config.mode==="optional"&&choice==="custom"))?config:undefined;
  const editor=useRef<EditorHandle>(null), lock=useRef(false);
  const [saving,busy]=useState(false);
  const existing=basket.lines.reduce((n,l)=>n+(l.productId===line.productId&&l.color===color&&l.size===size?l.quantity:0),0);
  const quantity = existing + units;
  const canAdd = !saving && config?.mode!=="paused" && (config?.mode!=="optional"||!!choice) && (!variant || (selected && selected.stock >= quantity));
  function chooseColor(value: string) {
    const next = product.variants.find((v) => v.color === value);
    setUnits(1);
    setColor(value);
    setSize(next?.sizes.find((s) => s.stock >= 1)?.size || "");
  }

  if (!layout) return <LoadingDesign id={website.template.id} message="Loading product…" />;
  const { Detail } = layout;
  const gallery = (
    <ProductGallery
      key={color}
      autoplay={website.homepage?.autoplay}
      seconds={website.homepage?.slideSeconds}
      name={product.name}
      compact={compact}
      images={Array.from(new Set([...(variant?.images || []), ...product.images]))}
    />
  );
  const name = <h1>{product.name}</h1>,
    price = <p className="sf-amount">{money(line.price)}</p>;
  const options = variant && (
    <fieldset style={{display:"contents"}} disabled={saving}>
      {["velocity", "bloom", "vista"].includes(website.template.id) ? (
        <fieldset>
          <legend>Color</legend>
          <div className="sf-choices">
            {product.variants.map((v) => (
              <button
                key={v.color}
                aria-pressed={v.color === color}
                disabled={!v.sizes.some((s) => s.stock >= 1)}
                onClick={() => chooseColor(v.color)}
              >
                {/^#[0-9a-f]{6}$/i.test(v.colorHex) && <i style={{ backgroundColor: v.colorHex }} />}
                {v.color}
              </button>
            ))}
          </div>
        </fieldset>
      ) : (
        <label className="block">
          Color
          <select
            className="mt-1 block w-full rounded border p-2"
            value={color}
            onChange={(e) => chooseColor(e.target.value)}
          >
            {product.variants.map((v) => (
              <option key={v.color} disabled={!v.sizes.some((s) => s.stock >= 1)}>
                {v.color}
              </option>
            ))}
          </select>
        </label>
      )}

      {["velocity", "prism"].includes(website.template.id) ? (
        <fieldset>
          <legend>Size</legend>
          <div className="sf-choices">
            {variant.sizes.map((s) => (
              <button
                key={s.size}
                disabled={s.stock < 1}
                aria-pressed={size === s.size}
                onClick={() => {
                  setUnits(1);
                  setSize(s.size);
                }}
              >
                {s.size}
              </button>
            ))}
          </div>
        </fieldset>
      ) : (
        <label>
          Size
          <select
            className="w-full mt-1"
            value={size}
            onChange={(e) => {
              setUnits(1);
              setSize(e.target.value);
            }}
          >
            {variant.sizes.map((s) => (
              <option key={s.size} disabled={s.stock < 1}>
                {s.size}
              </option>
            ))}
          </select>
        </label>
      )}
    </fieldset>
  );
  async function purchase(path: "/cart" | "/checkout") {
    if (!canAdd||lock.current||store.id==="preview") return;
    lock.current=true;
    try{
      if(customize){
        const d=await editor.current?.save();
        if(!d)return;
        setQuantity({...line,designId:d.id,designRevision:d.revision,price:d.total/100},units);
      }else setQuantity(line, units+(basket.lines.find(l=>lineKey(l)===lineKey(line))?.quantity||0));
    }catch(e){toast.error(e instanceof Error?e.message:"Could not save cart");return}
    finally{lock.current=false}
    moved();
    navigate(root + path);
  }
  async function share() {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: product.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Product link copied");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        toast.error("Copy this page’s link from the address bar.");
    }
  }
  const buy = (<>
    {config?.mode==="paused"&&<p role="status">Temporarily unavailable</p>}
    {config?.mode==="optional"&&<div className="pd">
      Choose a style
      <div className="pd-actions">
        <button type="button" disabled={saving} aria-pressed={choice==="plain"} onClick={()=>pick("plain")}>Standard</button>
        <button type="button" disabled={saving} aria-pressed={choice==="custom"} onClick={()=>pick("custom")}>{config.button||"Personalize"}</button>
      </div>
    </div>}
    {customize&&<Designer key={product.id} config={customize} path={store.id==="preview"?undefined:draftPath(store.slug,product.id)} color={color} size={size} base={line.price} quantity={units} ref={editor} onBusy={busy}/>}

    <div className="sf-purchase">
      {labels?.productNote && <p className="sf-page-note">{labels.productNote}</p>}
      <div className="sf-count">
        <div role="group" aria-label="Quantity">
          <button aria-label="Decrease amount" disabled={saving || units === 1} onClick={() => setUnits(units - 1)}>
            −
          </button>
          <output>{units}</output>
          <button
            aria-label="Increase amount"
            disabled={!canAdd || (selected && quantity >= selected.stock)}
            onClick={() => setUnits(units + 1)}
          >
            +
          </button>
        </div>
        {selected && <small>{Math.max(0, selected.stock - existing)} available</small>}
        {!compact && (
          <button aria-label="Share product" onClick={share}>
            <Share2 size={18} />
          </button>
        )}
      </div>
      <Button className="sf-add" disabled={!canAdd} onClick={() => purchase("/cart")}>
        {saving?"Saving…":config?.mode==="optional"&&!choice?"Choose style above":canAdd ? labels?.addToCart || "Add to cart" : "Unavailable"}
      </Button>
      {!compact && (
        <button className="sf-direct" disabled={!canAdd} onClick={() => purchase("/checkout")}>
          {basket.lines.length ? labels?.buyWithCart || "Buy now with cart" : labels?.buyNow || "Buy now"}
        </button>
      )}
    </div></>
  );
  const specs = (
    <details>
      <summary data-copy="specifications" className="cursor-pointer py-3">{labels?.specifications || "Specifications"}</summary>
      <dl>
        <dt>Category</dt>
        <dd>{product.category}</dd>
        {variant && (
          <>
            <dt>Colors</dt>
            <dd>{product.variants.map((v) => v.color).join(", ")}</dd>
            <dt>Sizes</dt>
            <dd>{variant.sizes.map((s) => s.size).join(", ")}</dd>
          </>
        )}
      </dl>
    </details>
  );
  if (compact)
    return (
      <div className="sf-detail sf-quick-product">
        {gallery}
        <section className="sf-buy">
          {name}
          {price}
          {options}
          {buy}
          <Link className="underline" to={root + "/products/" + product.id}>
            {labels?.fullDetails || "Full product details"}
          </Link>
        </section>
      </div>
    );
  return (
    <Detail
      product={product}
      labels={labels}
      name={name}
      price={price}
      wish={<HeartButton id={product.id} />}
      gallery={gallery}
      description={product.description && <p className="sf-description">{product.description}</p>}
      options={options}
      buy={<>{buy}<ItemPolicy website={website} rule={product.returnRule} root={root}/></>}
      specs={specs}
    />
  );
}
export default function ProductPage() {
  const { id = "" } = useParams();
  const { root, store, website, products } = useShop();
  const key = "viewed:" + store.id;
  const { optional } = useCookiePreferences();
  const [history, update] = useState<string[]>([]);
  const current = products.find((p) => p.id === id);
  useEffect(() => {
    if (!optional) {
      update([]);
      return;
    }
    if (!current) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || "[]");
      const ids = Array.isArray(saved)
        ? saved.filter((v) => typeof v === "string" && v !== id).slice(0, 6)
        : [];
      update(ids);
      sessionStorage.setItem(key, JSON.stringify([id, ...ids]));
    } catch {
      update([]);
    }
  }, [key, id, current, optional]);
  const recent = history.flatMap((pid) => products.find((p) => p.id === pid && pid !== id) || []).slice(0, 4);
  const related = products
    .filter((p) => p.id !== id && !recent.includes(p))
    .sort((a, b) => Number(b.category === current?.category) - Number(a.category === current?.category))
    .slice(0, 4);
  const query = useQuery({
    queryKey: ["public-product", store.id, id],
    queryFn: ({ signal }) => getStorefrontProduct(store.slug, id, signal),
    retry: false,
  });
  return (
    <>
      <Link className="underline" to={root}>
        {website.labels?.backToShop || "Back to shop"}
      </Link>
      {query.isError ? (
        <p role="alert">
          {query.error.message}{" "}
          <button className="underline" onClick={() => query.refetch()}>
            Retry
          </button>
        </p>
      ) : query.data ? (
        <>
          <ProductOptions key={id} product={query.data} />
          {!!recent.length && (
            <section className="sf-section">
              <div className="sf-row">
                <h2>{website.labels?.recent || "Recently viewed"}</h2>
              </div>
              <ProductGrid products={recent} root={root} />
            </section>
          )}
          <Reviews key={"r" + id} product={id} />
          {related && related.length > 0 && (
            <section className="sf-section">
              <div className="sf-row">
                <h2>{website.labels?.related || (website.template.id === "prism" ? "More from the lookbook" : "You might also like")}</h2>
              </div>
              <ProductGrid products={related} root={root} />
            </section>
          )}
        </>
      ) : (
        <LoadingDesign id={website.template.id} message="Loading product…" />
      )}
    </>
  );
}
