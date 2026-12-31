import { useAuth } from "@/context/AuthContext";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { request, type ApiProduct } from "@/services/api";
import { useShop, type CartLine } from "@/pages/storefront/Storefront";
import { Dialog, DialogTitle, DialogContent } from "@/components/ui/dialog";
import { type Design, draftPath } from "./model";
import { usePhotos } from "./usePhotos";
import { Proof, Bill } from "./Proof";
import { Designer, type EditorHandle } from "./Designer";

export function Review({ path, d, quantity }: { path: string; d: Design; quantity: number }) {
  const { images, error } = usePhotos(path, d.config, d.answers);
  return (
    <>
      <Proof {...d} images={images} />
      {error}
      <Bill charges={d.charges} base={d.variantPrice} quantity={quantity} />
    </>
  );
}
export function CartDesign({ line, product }: { line: CartLine; product?: ApiProduct }) {
  const { user } = useAuth();
  const { store, root, setQuantity, replaceDesign, basket } = useShop();
  const path = draftPath(store.slug, line.productId),
    url = path + "/" + line.designId;
  const { data: d, isLoading } = useQuery({
    queryKey: [url, line.designRevision, user?.id],
    queryFn: () => request<Design>(url),
    retry: false,
    gcTime: 0,
  });
  const [draft, edit] = useState<Design>(),
    [copy, duplicate] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const editor = useRef<EditorHandle>(null);
  const cfg = product?.personalization;
  const base =
    product?.variants.find((v) => v.color === line.color)?.sizes.find((s) => s.size === line.size)?.price ??
    product?.basePrice;
  const valid =
    d &&
    d.revision === line.designRevision &&
    cfg &&
    cfg.mode !== "paused" &&
    cfg.version === d.config.version &&
    base !== undefined;
  async function open(isCopy: boolean) {
    wait(true);
    fail("");
    try {
      const clone = await request<Design>(url + "/duplicate", {
        method: "POST",
        body: JSON.stringify({ revision: line.designRevision, edit: !isCopy }),
      });
      duplicate(isCopy);
      edit(clone);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function save() {
    try {
      if (
        JSON.parse(localStorage.getItem("public-store-cart:" + store.id) || "null")?.requestId !== basket.requestId
      ) {
        fail("Your cart changed in another tab. Refresh it before saving.");
        return;
      }
    } catch {
      fail("Allow browser storage, then retry.");
      return;
    }
    const next = await editor.current?.save();
    if (!next) return;
    const item = { ...line, price: next.total / 100, designId: next.id, designRevision: next.revision };
    try {
      if (copy) setQuantity(item, 1);
      else replaceDesign(line, item);
      edit(undefined);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <section className="pd pd-cart">
      <strong>
        Personalized · {line.quantity} identical {line.quantity === 1 ? "copy" : "copies"}
      </strong>
      {isLoading ? (
        "Opening design…"
      ) : valid ? (
        <>
          <Review path={url} d={d} quantity={line.quantity} />
          <div className="pd-actions">
            <button type="button" disabled={busy} onClick={() => open(false)}>
              Edit design
            </button>
            <button type="button" disabled={busy} onClick={() => open(true)}>
              Duplicate design
            </button>
          </div>
        </>
      ) : (
        <p role="alert">
          Design unavailable or changed. Return to the original tab or remove this item and create a new design.
        </p>
      )}
      <Link to={root + "/products/" + line.productId}>Add another design</Link>
      {!draft && error && <p role="alert">{error}</p>}
      <Dialog
        open={!!draft}
        onOpenChange={(on) => {
          if (!on && !busy) edit(undefined);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[95vw] overflow-y-auto">
          <DialogTitle>{copy ? "Duplicate" : "Edit"} design</DialogTitle>
          {draft && (
            <Designer
              key={draft.id}
              initial={draft}
              color={line.color}
              size={line.size}
              base={base ?? draft.variantPrice}
              quantity={copy ? 1 : line.quantity}
              config={draft.config}
              ref={editor}
              path={path}
              onBusy={wait}
            />
          )}
          {error && <p role="alert">{error}</p>}
          <button className="rounded-lg bg-slate-900 text-white p-3" disabled={busy} onClick={save}>
            {copy ? "Add copy to cart" : "Save design changes"}
          </button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
