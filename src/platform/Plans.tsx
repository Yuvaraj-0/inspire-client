import { useContext, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Crown, Layers3, Pencil, Plus, X } from "lucide-react";
import { registry } from "@/components/storefront/templates/registry";
import { planChanged } from "@/lib/planRefresh";
import { Session, platform, usePlatform, money, title } from "./data";

type Offer = {
  name: string; id: string; tier: "free" | "basic" | "premium";
  price: number; productLimit: number | null; listed: boolean; providerId: string; effectiveId?: string;
};
export type Catalog = { items: Offer[]; revision: number; mode: string; ready: boolean; automaticTestPlans: boolean };
type Draft = { item: Offer; create: boolean; revision: number };
const basicDesigns = Object.values(registry).filter(design => design.tier !== "Premium").length;
const builtIn = ["free", "basic", "premium"];
const blank: Offer = { name: "", id: "", tier: "basic", price: 299, productLimit: 100, listed: true, providerId: "" };
function code(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/, "");
}
export default function Plans() {
  const { data, error, retry } = usePlatform<Catalog>("/plans");
  const { proof } = useContext(Session);
  const cache = useQueryClient();
  const [draft, setDraft] = useState<Draft>();
  const [issue, setIssue] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  function open(item: Offer, create = false) {
    setSaved(""); setIssue("");
    setDraft({ item, create, revision: data!.revision });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !draft) return;
    const form = new FormData(e.currentTarget);
    const { create, revision, item } = draft;
    const name = String(form.get("name")).trim();
    setBusy(true); setIssue("");
    try {
      const result = await platform<{ testPlanLinked?: boolean }>("/plans", proof, {
        id: item.id || form.get("id"), name, create, revision,
        price: Number(form.get("price")), productLimit: item.id === "premium" ? null : Number(form.get("productLimit")),
        tier: create ? form.get("tier") : item.tier,
        ...(form.has("providerId") && { providerId: form.get("providerId") }),
        reason: form.get("reason"),
        listed: builtIn.includes(item.id) || form.has("listed"),
      });
      setDraft(undefined);
      setSaved(name + (create ? " added" : " updated") +
        (result.testPlanLinked ? " · Razorpay test plan linked" : "") + " · Recorded in the audit log");
      void planChanged(cache);
      retry();
    } catch (err) {
      setIssue(err instanceof Error ? err.message : "Unable to save plan");
    } finally { setBusy(false); }
  }
  if (!data) return error ? <button onClick={retry}>Reload plans</button> : <p>Loading pricing…</p>;
  const item = draft?.item;
  const free = item?.tier === "free";
  return <div className="pc">
    <div className="pc-bar">
      <div><b>Monthly plans · INR</b><p>Razorpay {data.ready ? data.mode : "unavailable"} · {data.items.filter(p => p.listed).length} listed</p></div>
      {!draft && <button className="go" onClick={() => open(blank, true)}><Plus size={17}/>Add plan</button>}
    </div>
    {saved && <p className="pc-saved" role="status"><Check size={18}/>{saved}</p>}
    {draft && item && <form onSubmit={submit} className="pc-editor">
      <div className="pc-bar"><h2>{draft.create ? "Add billing plan" : "Edit " + item.name}</h2>
        <button type="button" aria-label="Close editor" disabled={busy} onClick={() => setDraft(undefined)}><X size={16}/></button>
      </div>
      <div className="pc-grid">
        <label>Plan name<input name="name" defaultValue={item.name} minLength={2} maxLength={40} required
          onChange={e => { const input = e.target.form?.elements.namedItem("id") as HTMLInputElement;
            if (draft.create && input && !input.dataset.manual) input.value = code(e.target.value); }}/></label>
        <label>Plan code<input name="id" pattern="[a-z][a-z0-9\-]{1,39}" required defaultValue={item.id}
          onChange={e => { e.target.dataset.manual = "yes"; }} readOnly={!draft.create} placeholder="studio"/></label>
        <label>Monthly price (₹)<input name="price" type="number" min={free ? 0 : 1} max={1000000}
          defaultValue={item.price} readOnly={free} required/></label>
        <label>Product limit{item.id === "premium" ? <input readOnly value="Unlimited"/> :
          <input name="productLimit" type="number" min={1} max={100000} required defaultValue={item.productLimit ?? 100}/>}</label>
        <label>Included benefits<select name="tier" defaultValue={item.tier} disabled={!draft.create}>
          {free && <option value="free">Free</option>}
          <option value="basic">Basic · {basicDesigns} templates</option><option value="premium">Premium · All {Object.keys(registry).length} templates and own domain</option>
        </select></label>
        {!free && !data.automaticTestPlans && <label>Razorpay plan ID (optional)<input name="providerId" defaultValue={item.providerId}
          placeholder={item.effectiveId || "plan_…"} maxLength={85}/></label>}
      </div>
      {!builtIn.includes(item.id) && <label className="pc-toggle"><input type="checkbox" name="listed" defaultChecked={item.listed}/>List for new sellers</label>}
      <p>Plan codes and benefit groups stay fixed after creation. Quota changes apply immediately. Existing subscriptions keep their renewal price.</p>
      {!free && (data.automaticTestPlans
        ? <p>{data.ready
          ? "New plans and price changes automatically link a matching monthly Razorpay test plan. No live payment is taken."
          : "Configure Razorpay test billing before adding a paid plan or changing its price."}</p>
        : <p>Link a matching monthly INR plan for checkout. Without an ID, only the original Basic and Premium prices can use the server defaults.</p>)}
      <label>Reason for change<input name="reason" placeholder="Why are you changing this offer?" required minLength={5} maxLength={240}/></label>
      {issue && <p role="alert">{issue}</p>}
      <div className="pc-actions"><button className="go" disabled={busy}>{busy ? "Saving…" : draft.create ? "Create plan" : "Save changes"}</button>
        <button type="button" disabled={busy} onClick={() => setDraft(undefined)}>Cancel</button></div>
    </form>}
    {!draft && <div className="pc-list">{data.items.map(p => <article key={p.id}>
      <div className="pc-bar"><span>{p.tier === "premium" ? <Crown size={17}/> : <Layers3 size={17}/>}{title(p.tier)} benefits</span>
        <small>{p.listed ? "Listed" : "Hidden"}</small></div>
      <h2>{p.name}</h2>
      <div><strong>{money(p.price * 100)}</strong> / month</div>
      <p>{p.productLimit?.toLocaleString("en-IN") ?? "Unlimited"} products</p>
      <p>{p.tier === "free" ? "No payment required" : p.effectiveId && data.ready
        ? data.mode === "sandbox" ? "Razorpay test plan linked" : "Razorpay · " + data.mode
        : "Manual access only"}</p>
      <button aria-label={"Edit " + p.name} onClick={() => open(p)}><Pencil size={15}/>Edit plan</button>
    </article>)}</div>}
  </div>;
}
