import type { ApiProduct, PublicWebsite, StoreSettings } from "@/services/api";
import { copyPages, type CopyPage } from "@/lib/storefrontCopy";
import { AllProducts, ShopProvider } from "@/pages/storefront/Storefront";
import { StoreDetails } from "@/pages/storefront/Information";
import { ProductOptions } from "@/pages/storefront/ProductPage";
import { StoreCart } from "@/pages/storefront/CartCheckout";
import { CheckoutPreview } from "@/pages/storefront/GuestCheckout";
import { StoreHome } from "@/pages/storefront/Theme";

export type PreviewProps = { store: StoreSettings; website: PublicWebsite; products: ApiProduct[] };

export function PagePicker({ page, select }: { page: CopyPage; select: (page: CopyPage) => void }) {
  return <select className="tg-picker" aria-label="Preview page" value={page}
    onChange={event => select(event.target.value as CopyPage)}>
    {Object.entries(copyPages).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
  </select>;
}

// Never mount the customer session, persistent basket, or live payment components in the editor.
export function PagePreview({ page, product, store, website, products }: PreviewProps & {
  page: CopyPage; product?: ApiProduct;
}) {
  if (page === "home") return <StoreHome store={store} website={website} products={products}/>;
  const variant = product?.variants.find(v => v.sizes.some(s => s.stock > 0)) || product?.variants[0];
  const size = variant?.sizes.find(s => s.stock > 0) || variant?.sizes[0];
  const lines = product && page !== "product" ? [{
    productId: product.id, name: product.name, price: size?.price ?? product.basePrice,
    color: variant?.color || "", size: size?.size || "", quantity: 1,
  }] : [];
  const root = "/s/" + store.slug;
  const ignore = () => {};
  const context = {
    store: { ...store, id: "preview" }, website, products, root, basket: { requestId: "preview", lines },
    setQuantity: ignore, clear: ignore, replaceDesign: ignore, mergeItems: ignore,
  };
  return (
    <ShopProvider value={context}>
      {page === "products" ? <AllProducts/> :
        page === "product" ? product ? (
          <>
            <span data-copy="backToShop" className="underline">{website.labels?.backToShop || "Back to shop"}</span>
            <ProductOptions key={product.id} product={product}/>
          </>
        ) : <p className="sf-empty">Add a product to preview its details.</p> :
        page === "cart" ? <StoreCart/> :
        page === "checkout" ? <CheckoutPreview/> :
        <StoreDetails previewPath={page}/>}
    </ShopProvider>
  );
}
