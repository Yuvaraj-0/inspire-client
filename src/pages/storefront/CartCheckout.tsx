import {CartDesign} from "@/designs/CartDesign";
import {ItemPolicy} from "@/returns/policy";
import { design } from "@/components/storefront/templates/registry";
import { useDesign } from "@/components/storefront/templates/types";
import { LoadingDesign, ProductImage } from "./Theme";
import { imageOf } from "@/components/storefront/templates/presentation";
import { Reminders } from "@/premium/Recovery";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { whatsappEligibility } from "@/services/api";
import { lineKey, money, useShop, type CartLine } from "./Storefront";

const subtotal = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + Math.round(line.price * 100) * line.quantity, 0) / 100;

export function EmptyCart() {
  const { root, website } = useShop();
  const Mark = design(website.template.id).symbol;
  return (
    <div className="sf-empty">
      <Mark size={62} strokeWidth={1} aria-hidden />
      <p data-copy="emptyCart">{website.labels?.emptyCart || "Your cart is empty."}</p>
      <Link data-copy="continueShopping" className="underline" to={root}>
        {website.labels?.continueShopping || "Continue shopping"}
      </Link>
    </div>
  );
}

function WhatsAppOrder() {
  const { store, root, website } = useShop();
  const navigate = useNavigate();
  const eligibility = useQuery({
    queryKey: ["whatsapp", store.id, store.slug],
    initialData: website.features ? { eligible: website.features.whatsappOrdering } : undefined,
    queryFn: ({ signal }) => whatsappEligibility(store.slug, signal),
    retry: false,
    refetchInterval: 60000,
  });
  return eligibility.data?.eligible ? (
    <Button variant="outline" onClick={() => navigate(root + "/checkout?via=whatsapp")}>
      Order on WhatsApp
    </Button>
  ) : null;
}

export function StoreCart({ compact = false }: { compact?: boolean }) {
  const { root, basket, setQuantity, products, website } = useShop();
  const { layout, preview } = useDesign();
  if (!layout) return <LoadingDesign id={website.template.id} message="Loading cart…" />;
  const { Bag } = layout;
  const heading = <><h1 data-copy="cartTitle">{website.labels?.cartTitle || "Your cart"}</h1>
    {website.labels?.cartNote && <p data-copy="cartNote" className="sf-page-note">{website.labels.cartNote}</p>}</>;
  const lines = basket.lines.map((line) => {
    const p = products.find((p) => p.id === line.productId);
    const img = p?.variants.find((v) => v.color === line.color)?.images[0] || (p && imageOf(p));
    return {
      key: lineKey(line),
      quantity: line.quantity,
      total: money((Math.round(line.price * 100) * line.quantity) / 100),
      photo: (
        <div className="sf-line-photo">
          <ProductImage src={img} />
        </div>
      ),
      info: (
        <div className="sf-line-info">
          <Link to={root + "/products/" + line.productId} className="font-medium">
            {line.name}
          </Link>
          <p className="text-sm text-muted-foreground">{[line.color, line.size].filter(Boolean).join(" / ")}</p>
          <p>{money(line.price)} each</p>
          {line.designId&&<CartDesign line={line} product={p}/>}
          <ItemPolicy website={website} root={root} rule={p?.returnRule}/>
        </div>
      ),
      controls: (
        <div className="sf-quantity flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label={"Decrease quantity of " + line.name}
            disabled={line.quantity <= 1}
            onClick={() => setQuantity(line, line.quantity - 1)}
          >
            −
          </Button>
          <span>{line.quantity}</span>
          <Button
            variant="outline"
            size="sm"
            aria-label={"Increase quantity of " + line.name}
            onClick={() => setQuantity(line, line.quantity + 1)}
          >
            +
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setQuantity(line, 0)}>
            Remove
          </Button>
        </div>
      ),
    };
  });
  const items = (
    <ul className="sf-bag divide-y">
      {lines.map((line) => (
        <li key={line.key} className="sf-line">
          {line.photo}
          {line.info}
          {line.controls}
        </li>
      ))}
    </ul>
  );
  const summary = <p>Subtotal {money(subtotal(basket.lines))}</p>;
  const actions = (
    <div className="sf-checkout-actions">
      <Button asChild>
        <Link data-copy="checkoutLink" to={root + "/checkout"}>{website.labels?.checkoutLink || "Checkout"}</Link>
      </Button>
      {compact ? (
        <Link className="underline" to={root + "/cart"}>
          {website.labels?.viewCart || "View cart"}
        </Link>
      ) : (
        !preview && <WhatsAppOrder />
      )}
      <Link data-copy="continueShopping" className="underline" to={root}>
        {website.labels?.continueShopping || "Continue shopping"}
      </Link>
    </div>
  );
  return (
    <div className="sf-detail sf-cart-wrap">
      {!compact && !preview && <Reminders />}
      <div className="sf-cart-view">
        {!basket.lines.length ? (
          <>
            {heading}
            <EmptyCart />
          </>
        ) : (
          <Bag
            heading={heading}
            labels={website.labels}
            items={items}
            lines={lines}
            summary={summary}
            actions={actions}
            compact={compact}
            count={basket.lines.reduce((total, line) => total + line.quantity, 0)}
          />
        )}
      </div>
    </div>
  );
}
