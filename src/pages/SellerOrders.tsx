import { useState } from "react";
import { ChevronDown, ClipboardList, MapPin, Save, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageTitle, SearchBox, StatusBadge } from "@/components/seller/DashboardUI";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { amount, useSellerData } from "@/components/seller/sellerData";
import { saveShipment, type Shipping, sellerOrder, sellerOrders, setSellerOrderStatus, type SellerOrder } from "@/services/api";

const statuses = ["pending","paid","processing","shipped","out_for_delivery","delivered","cancelled"] as const;
function purchaser(order: SellerOrder) {
  const user = typeof order.userId === "object" ? order.userId : null;
  return order.address?.name || user?.name || user?.email || "Customer";
}
function payment(order: SellerOrder) {
  if (order.paymentMethod === "simulation" || order.paymentMethod==="razorpay_test") return "Test payment · No charge";
  if (order.paymentMethod === "cod") return "Cash on delivery";
  if (order.paymentMethod === "razorpay" || order.razorpayOrderId) return "Razorpay";
  return "Payment method unavailable";
}

const shipmentFields = [
  ["courierName","Courier company","text"],["trackingNumber","Tracking number","text"],
  ["trackingUrl","Courier tracking URL","url"],["estimatedDeliveryDate","Estimated delivery date","date"],
  ["customerNote","Note visible to customer","text"]
] as const;
function ShipmentForm({order,refresh}: {order:SellerOrder;refresh:()=>Promise<unknown>}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  return <details className="border-t pt-4">
    <summary className="cursor-pointer font-medium">Shipping information</summary>
    <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={async event=>{
      event.preventDefault();
      const fields=Object.fromEntries(new FormData(event.currentTarget)) as Shipping;
      setBusy(true); setError("");
      try { await saveShipment(order.id,fields); await refresh(); toast.success("Shipment saved"); }
      catch(err) { setError(err instanceof Error ? err.message : "Could not save shipment"); }
      finally { setBusy(false); }
    }}>
      {shipmentFields.map(([key,label,type])=><label key={key}>{label}
        <input className="mt-1 block min-w-0 w-full rounded border bg-background p-2" name={key} type={type}
          defaultValue={order.shipping?.[key]} maxLength={type==="url"?2048:key==="customerNote"?500:120}/>
      </label>)}
      <Button disabled={busy} className="self-end"><Save/>{busy?"Saving…":"Save shipping"}</Button>
      {error && <p role="alert">{error}</p>}
    </form>
  </details>
}

function DeliveryMap({ id }: { id: string }) {
  const detail = useSellerData("order:" + id, signal => sellerOrder(id, signal));
  if (detail.isError) return <p role="alert">Couldn’t check the delivery pin.{" "}
    <Button variant="outline" onClick={() => detail.refetch()}>Retry</Button></p>;
  const pin = detail.data?.deliveryPin;
  if (pin?.consent !== true || !Number.isFinite(pin.latitude) || Math.abs(pin.latitude) > 90 ||
    !Number.isFinite(pin.longitude) || Math.abs(pin.longitude) > 180 ||
    !Number.isFinite(pin.accuracy) || pin.accuracy <= 0 || pin.accuracy > 200) return null;
  const query = encodeURIComponent(pin.latitude + "," + pin.longitude);
  return <div className="flex flex-wrap items-center gap-2">
    <Button asChild variant="outline" className="h-auto max-w-full whitespace-normal py-2">
      <a href={"https://www.google.com/maps/search/?api=1&query=" + query}
        target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        <MapPin aria-hidden/>View location on Google Maps
      </a>
    </Button>
    <span className="sd-hint">Customer’s pin · Reported accuracy ±{Math.ceil(pin.accuracy)} m</span>
  </div>;
}

function OrderDetail({ order, refresh }: { order: SellerOrder; refresh: () => Promise<unknown> }) {
  const [pending,setPending]=useState(order.status);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const address=order.address;
  async function save() {
    setBusy(true); setError("");
    try { await setSellerOrderStatus(order.id,pending); await refresh(); toast.success("Order status updated"); }
    catch(e) {setError(e instanceof Error?e.message:"Could not update order");}
    finally {setBusy(false);}
  }
  return <div className="sd-detail space-y-4">
    <h3 className="sd-subtitle"><ClipboardList size={18}/>Order details</h3>
    <p className="sd-hint">Order #{order.id}</p>
    <div><p>{purchaser(order)}</p>{order.customer?.email && <p>{order.customer.email}</p>}
      <p>{[address?.address,address?.landmark,address?.city,address?.state,address?.pincode].filter(Boolean).join(", ") || "Address unavailable"}</p>
      <p>{[address?.phone1,address?.phone2].filter(Boolean).join(" / ") || "Phone unavailable"}</p></div>
    {address?.deliveryInstructions && <p>Delivery instructions · {address.deliveryInstructions}</p>}
    <DeliveryMap id={order.id}/>
    <ul className="divide-y">{order.items.map((item,i)=><li key={i} className="flex flex-wrap justify-between gap-2 py-2">
      <span>{[item.name, [item.color,item.size].filter(Boolean).join(" / ")].filter(Boolean).join(" · ")}</span><span>{item.quantity} × {amount(item.price)}</span></li>)}</ul>
    <div className="flex flex-wrap items-end gap-3">
      <label className="block">New status<select value={pending} disabled={busy} onChange={e=>setPending(e.target.value as SellerOrder["status"])} className="mt-1 block rounded border bg-background p-2">
        {statuses.map(s=><option key={s} value={s} disabled={s!==order.status && (s==="paid" || order.status==="delivered" || statuses.indexOf(s)<statuses.indexOf(order.status))}>{s.replace(/_/g," ")}</option>)}</select></label>
      <Button onClick={save} disabled={busy || pending===order.status}><Save/>{busy?"Saving…":"Update status"}</Button></div>
    <ShipmentForm order={order} refresh={refresh}/>
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}

export default function SellerOrders() {
  const q=useSellerData("orders",sellerOrders);
  const [params,setParams]=useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const orders = q.data || [];
  const visible = orders.filter(o => (!status || o.status === status) &&
    [purchaser(o), "#"+o.id, o.address?.phone1].some(s => s?.toLowerCase().includes(search.trim().toLowerCase())));
  const selected = params.get("order");
  return <section>
    <PageTitle title="Orders" subtitle="Review purchases, check delivery details and update fulfillment."/>
    <div className="sd-panel">
      {!!orders.length && <div className="sd-tools">
        <SearchBox label="Search by customer, phone or order ID" value={search} change={setSearch}/>
        <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map(s => <option key={s} value={s}>{s[0].toUpperCase()+s.slice(1).replace(/_/g," ")}</option>)}
        </select>
      </div>}
      {q.isError ? <p role="alert">Could not load orders. <Button onClick={()=>q.refetch()}>Retry</Button></p> :
        !q.data ? <p className="sd-pad" role="status">Loading orders…</p> :
        !orders.length ? <EmptyState icon={ShoppingBag} title="No orders yet."><p>Customer orders will appear here after checkout.</p></EmptyState> :
        !visible.length ? <EmptyState icon={ClipboardList} title="No matching orders">
          <Button variant="ghost" onClick={() => { setSearch(""); setStatus(""); }}>Clear filters</Button></EmptyState> :
        <ul className="sd-list">{visible.map(o => {
          const expanded = selected === o.id;
          return <li key={o.id}>
            <div className="sd-record">
              <div><h3>{purchaser(o)}</h3><p title={"#"+o.id}>#{o.id.slice(-8)} · {new Date(o.createdAt).toLocaleDateString()}</p></div>
              <div className="sd-price-cell">{amount(o.totalAmount)}<p>{payment(o)}</p></div>
              <StatusBadge status={o.status}/>
              <Button variant="outline" aria-expanded={expanded} onClick={()=>setParams(expanded ? {} : {order:o.id})}>
                {expanded ? "Close details" : "View details"}<ChevronDown className={expanded ? "rotate-180" : ""}/>
              </Button>
            </div>
            {expanded && <OrderDetail key={o.id+o.status} order={o} refresh={async () => {
              setStatus(""); return q.refetch();
            }}/>}
          </li>;
        })}</ul>}
    </div>
  </section>;
}
