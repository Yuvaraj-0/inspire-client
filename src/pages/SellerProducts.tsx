import PageGuide, { type GuideHandle } from "@/components/seller/guide/PageGuide";
import { useState, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Box, Package, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sellerProducts, deleteSellerProduct } from "@/services/api";
import { CategoryManager } from "@/components/seller/SellerCategories";
import ProductEditor from "@/components/seller/ProductEditor";
import { EmptyState, PageTitle, SearchBox } from "@/components/seller/DashboardUI";
import { useOverview, useSellerData, amount } from "@/components/seller/sellerData";

export default function SellerProducts() {
  const guide = useRef<GuideHandle>(null);
  const [guidedEdit, setGuidedEdit] = useState(false);
  const products = useSellerData("products", sellerProducts);
  const usage = useOverview();
  const [params, setParams] = useSearchParams();
  const [deleting, setDeleting] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const editing = products.data?.find(p => p.id === params.get("edit"));
  const open = params.has("new") || !!editing;
  const full = usage.data && usage.data.limit !== null && usage.data.productCount >= usage.data.limit;
  const list = products.data ?? [];
  const categories = [...new Set(list.map(p => p.category))].sort();
  const visible = list.filter(p => (!category || p.category === category) &&
    [p.name,p.category].some(s => s.toLowerCase().includes(search.trim().toLowerCase())));

  function reset() { setSearch(""); setCategory(""); }
  function refresh() { void products.refetch(); void usage.refetch(); }
  function editor(next: Record<string,string>) {
    setGuidedEdit(!!(next.new || next.edit) && !!guide.current?.active);
    setParams(next); setError(""); setDeleting(""); window.scrollTo(0,0);
  }
  async function remove() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await deleteSellerProduct(deleting);
      if (visible.length === 1) reset();
      setDeleting(""); refresh(); toast.success("Product deleted");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete product"); }
    finally { setBusy(false); }
  }
  return <section>
    <PageGuide ref={guide} continueEditor={guidedEdit} key={open ? "editor" : "catalog"} name={open ? "editor" : "products"}/>
    <PageTitle title="Products" subtitle={usage.data && <>{usage.data.productCount} {usage.data.limit === null ? "listed · Unlimited products" : `of ${usage.data.limit} products`} · <span className="capitalize">{usage.data.planName || usage.data.plan}</span> plan</>}>
      {!open && <div className="flex flex-wrap gap-2">
        <CategoryManager onChange={reset}/>
        {full && <Button asChild><Link to="/dashboard/billing">View plans</Link></Button>}
        {!full && <Button data-help="new-product" disabled={busy} onClick={() => editor({new:"1"})}><Plus/>Add product</Button>}
      </div>}
    </PageTitle>
    {full && !editing && <p className="sd-hint mb-4">Product limit reached. Existing products can still be edited or removed.</p>}
    {open ? <ProductEditor key={editing?.id || "new"} product={editing} cancel={() => editor({})}
      quotaChanged={() => void usage.refetch()} done={() => {
        editor({}); reset(); refresh(); toast.success(editing ? "Product updated" : "Product added");
      }}/> :
      <div className="sd-panel">
        {!!list.length && <div className="sd-tools">
          <SearchBox label="Search products" value={search} change={setSearch}/>
          <select aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>}
        {products.isError ? <p role="alert">Could not load products. <Button onClick={()=>products.refetch()}>Retry</Button></p> :
          !products.data ? <p className="sd-pad" role="status">Loading products…</p> :
          !list.length ? <EmptyState icon={Package} title="No products yet."><p>Add your first item to start building your catalog.</p></EmptyState> :
          !visible.length ? <EmptyState icon={Box} title="No matching products"><Button variant="ghost" onClick={reset}>Clear filters</Button></EmptyState> :
          <ul className="sd-list">{visible.map(p => {
            const photo = p.images[0] || p.variants.find(v=>v.images.length)?.images[0];
            return <li key={p.id}>
              <div className="sd-record">
                {photo ? <img className="sd-thumb" src={photo} alt="" loading="lazy"/> :
                  <span className="sd-symbol sd-thumb"><Package size={22}/></span>}
                <div><h3>{p.name}</h3><p className="capitalize">{p.category}</p></div>
                <span className="sd-price-cell">{amount(p.basePrice)}</span>
                {deleting === p.id ? <div className="sd-item-actions">
                  <b>Delete {p.name}?</b>
                  <Button variant="destructive" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Confirm deletion"}</Button>
                  <Button disabled={busy} variant="outline" onClick={() => { setDeleting(""); setError(""); }}>Cancel</Button>
                </div> : <div className="sd-item-actions">
                  <Button disabled={busy} variant="outline" onClick={() => editor({edit:p.id})}><Pencil/>Edit</Button>
                  <Button disabled={busy} variant="ghost" className="sd-delete" onClick={() => { setError(""); setDeleting(p.id); }}><Trash2/>Delete</Button>
                </div>}
              </div>
              {deleting === p.id && error && <p role="alert">{error}</p>}
            </li>;
          })}</ul>}
      </div>}
  </section>;
}
