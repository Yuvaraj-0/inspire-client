import { useDesign } from "@/components/storefront/templates/types";
import { useMoveWish } from "@/premium/wishContext";
import { HeartButton } from "@/premium/Wishlist";
import { Reviews } from "@/premium/Reviews";
import { ProductGallery } from "@/components/storefront/templates/ProductGallery";
import { ProductGrid, LoadingDesign } from "./Theme";
import { useState } from "react";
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
  const { root, basket, setQuantity, website } = useShop();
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
  const quantity = (basket.lines.find((l) => lineKey(l) === lineKey(line))?.quantity || 0) + 1;
  const canAdd = !variant || (selected && selected.stock >= quantity);
  function chooseColor(value: string) {
    const next = product.variants.find((v) => v.color === value);
    setColor(value);
    setSize(next?.sizes.find((s) => s.stock >= 1)?.size || "");
  }

  if (!layout) return <LoadingDesign id={website.template.id} message="Loading product…" />;
  const { Detail } = layout;
  const gallery = (
    <ProductGallery
      key={color}
      name={product.name}
      compact={compact}
      images={Array.from(new Set([...(variant?.images || []), ...product.images]))}
    />
  );
  const name = <h1>{product.name}</h1>,
    price = <p className="sf-amount">{money(line.price)}</p>;
  const options = variant && (
    <>
      {["velocity", "bloom"].includes(website.template.id) ? (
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
                onClick={() => setSize(s.size)}
              >
                {s.size}
              </button>
            ))}
          </div>
        </fieldset>
      ) : (
        <label>
          Size
          <select className="w-full mt-1" value={size} onChange={(e) => setSize(e.target.value)}>
            {variant.sizes.map((s) => (
              <option key={s.size} disabled={s.stock < 1}>
                {s.size}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
  const buy = (
    <Button
      className="sf-add"
      disabled={!canAdd}
      onClick={() => {
        setQuantity(line, quantity);
        moved();
        navigate(root + "/cart");
      }}
    >
      {canAdd ? "Add to cart" : "Unavailable"}
    </Button>
  );
  const specs = (
    <details>
      <summary className="cursor-pointer py-3">Specifications</summary>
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
            Full product details
          </Link>
        </section>
      </div>
    );
  return (
    <Detail
      product={product}
      name={name}
      price={price}
      wish={<HeartButton id={product.id} />}
      gallery={gallery}
      description={product.description && <p className="sf-description">{product.description}</p>}
      options={options}
      buy={buy}
      specs={specs}
    />
  );
}
export default function ProductPage() {
  const { id = "" } = useParams();
  const { root, store, website, products } = useShop();
  const related =
    ["bloom", "prism", "lumiere"].includes(website.template.id) && products.filter((p) => p.id !== id).slice(0, 3);
  const query = useQuery({
    queryKey: ["public-product", store.id, id],
    queryFn: ({ signal }) => getStorefrontProduct(store.slug, id, signal),
    retry: false,
  });
  return (
    <>
      <Link className="underline" to={root}>
        Back to shop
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
          <Reviews key={"r" + id} product={id} />
          {related && related.length > 0 && (
            <section className="sf-section">
              <div className="sf-row">
                <h2>{website.template.id === "prism" ? "More from the lookbook" : "You might also like"}</h2>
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
