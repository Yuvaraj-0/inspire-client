import {OrderDesign} from "@/designs/OrderDesign";
import SellerReturns from "@/returns/SellerReturns";
import {OrderReturns} from "@/returns/OrderReturns";
import PageGuide from "@/components/seller/guide/PageGuide";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ClipboardList, Copy, MapPin, Save, ShoppingBag, Truck, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageTitle, SearchBox, StatusBadge } from "@/components/seller/DashboardUI";
import { useLocation, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { OrderGuide } from "@/components/seller/guide/Guide";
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
  const canShip = ["pending","paid","processing"].includes(order.status);
  return <details className="border-t pt-4" open={canShip || undefined}>
    <summary className="cursor-pointer font-medium">Shipping information</summary>
    {canShip && <p className="sd-hint mt-2">Pack and label the parcel. After drop-off or pickup, enter the courier and tracking number from your receipt. Update delivery here when it arrives.</p>}
    <form className="mt-4 grid gap-3 sm:grid-cols-2" onChange={() => setError("")} onSubmit={async event=>{
      event.preventDefault();
      const fields=Object.fromEntries(new FormData(event.currentTarget)) as Shipping;
      const dispatch = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "ship";
      if (dispatch && (!fields.courierName.trim() || !fields.trackingNumber.trim())) {
        setError("Enter the courier name and tracking number before marking this order shipped.");
        return;
      }
      setBusy(true); setError("");
      try { await saveShipment(order.id,fields,dispatch); await refresh(); toast.success(dispatch ? "Order marked shipped" : "Shipment saved"); }
      catch(err) { setError(err instanceof Error ? err.message : "Could not save shipment"); }
      finally { setBusy(false); }
    }}>
      {shipmentFields.map(([key,label,type])=><label key={key}>{label}
        <input className="mt-1 block min-w-0 w-full rounded border bg-background p-2" name={key} type={type}
          placeholder={key==="courierName" ? "India Post, DTDC or another courier" : undefined}
          defaultValue={order.shipping?.[key]} maxLength={type==="url"?2048:key==="customerNote"?500:120}/>
      </label>)}
      <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy} variant="outline"><Save/>{busy?"Saving…":"Save shipping"}</Button>
        {canShip && <Button type="submit" value="ship" disabled={busy}><Truck/>Mark shipped</Button>}
      </div>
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
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = panel.current;
    if (node && node.getBoundingClientRect().top > window.innerHeight * 0.75)
      node.scrollIntoView({block: "start"});
  }, [order.id]);
  async function save(next = pending) {
    setBusy(true); setError("");
    try { await setSellerOrderStatus(order.id,next); await refresh(); toast.success("Order status updated"); }
    catch(e) {setError(e instanceof Error?e.message:"Could not update order");}
    finally {setBusy(false);}
  }
  return <div ref={panel} className="sd-detail space-y-4 scroll-mt-24">
    <h3 className="sd-subtitle"><ClipboardList size={18}/>Order details</h3>
    <OrderGuide status={order.status}/>
    <p className="sd-hint">Order #{order.id}{order.viaWhatsApp && " · WhatsApp checkout"}</p>
    <div><p>{purchaser(order)}</p>{order.customer?.email && <p>{order.customer.email}</p>}
      <p>{[address?.address,address?.landmark,address?.city,address?.state,address?.pincode].filter(Boolean).join(", ") || "Address unavailable"}</p>
      <p>{[address?.phone1,address?.phone2].filter(Boolean).join(" / ") || "Phone unavailable"}</p></div>
    {address?.deliveryInstructions && <p>Delivery instructions · {address.deliveryInstructions}</p>}
    {address?.address && <Button variant="outline" onClick={async () => {
      const label = [purchaser(order), address.address, address.landmark,
        [address.city, address.state, address.pincode].filter(Boolean).join(", "),
        [address.phone1, address.phone2].filter(Boolean).join(" / ")].filter(Boolean).join("\n");
      try { await navigator.clipboard.writeText(label); toast.success("Delivery label copied"); }
      catch { toast.error("Copy the address and phone numbers above manually."); }
    }}><Copy/>Copy delivery label</Button>}
    <DeliveryMap id={order.id}/>
    <ul className="divide-y">{order.items.map((item,i)=><li key={i} className="flex flex-wrap justify-between gap-2 py-2">
      {item.image && <img src={item.image} alt="" loading="lazy" className="h-12 w-12 rounded object-cover"/>}
      <span className="min-w-0 flex-1 break-words">{[item.name, [item.color,item.size].filter(Boolean).join(" / ")].filter(Boolean).join(" · ")}</span><span>{item.quantity} × {amount(item.price)}</span>
      {item.designId&&<OrderDesign item={item} order={order.id} index={i} closed={["delivered","cancelled"].includes(order.status)}/>}</li>)}</ul>
    <div className="flex flex-wrap items-end gap-3">
      <label className="block">New status<select value={pending} disabled={busy} onChange={e=>setPending(e.target.value as SellerOrder["status"])} className="mt-1 block rounded border bg-background p-2">
        {statuses.map(s=><option key={s} value={s} disabled={s!==order.status && (s==="paid" || order.status==="delivered" ||
          (s==="shipped" && (!order.shipping?.courierName || !order.shipping?.trackingNumber)) || statuses.indexOf(s)<statuses.indexOf(order.status))}>{s.replace(/_/g," ")}</option>)}</select></label>
      <Button onClick={()=>save()} disabled={busy || pending===order.status}><Save/>{busy?"Saving…":"Update status"}</Button>
      {["shipped","out_for_delivery"].includes(order.status) && <Button disabled={busy} onClick={()=>save("delivered")}><CheckCircle2/>Mark delivered</Button>}
    </div>
    {order.status==="delivered"&&<OrderReturns admin id={order.id}/>}
    <ShipmentForm order={order} refresh={refresh}/>
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </div>;
}

export default function SellerOrders() {
  const q=useSellerData("orders",sellerOrders, rows => rows.length === 0);
  const [params,setParams]=useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const orders = q.data || [];
  const [custom,filter]=useState(false);
  const visible = orders.filter(o => (!custom||o.items.some(i=>i.designId)) && (!status || o.status === status) &&
    [purchaser(o), "#"+o.id, o.address?.phone1, o.address?.phone2, o.shipping?.trackingNumber].some(s => s?.toLowerCase().includes(search.trim().toLowerCase())));
  const selected = params.get("order");
  const entry = useLocation();
  useEffect(() => {
    if (!selected || !entry.state?.fromAlert) return;
    setSearch("");
    setStatus("");
    filter(false);
  }, [entry.key, selected, entry.state]);
  return <section>
    <PageGuide name="orders"/>
    <PageTitle title="Orders" subtitle="Review purchases, check delivery details and update fulfillment."/>
    <div className="rt-presets mb-4" aria-label="Order views">
      <button aria-pressed={!params.has("returns")} onClick={()=>setParams({})}>All orders</button>
      <button aria-pressed={params.has("returns")} onClick={()=>setParams({returns:"1"})}>Returns & exchanges</button>
    </div>
    {params.has("returns")?<SellerReturns/>:<>
    {!selected && orders.some(o => !["delivered","cancelled"].includes(o.status)) &&
      <p className="sg-tip mb-4">Choose <strong>View details</strong> for a step-by-step guide to packing, courier tracking and delivery.</p>}
    <div className="sd-panel">
      {!!orders.length && <div className="sd-tools">
        <SearchBox label="Search by customer, phone or order ID" value={search} change={setSearch}/>
        <label><input type="checkbox" checked={custom} onChange={e=>filter(e.target.checked)}/> Personalized</label>
        <select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map(s => <option key={s} value={s}>{s[0].toUpperCase()+s.slice(1).replace(/_/g," ")}</option>)}
        </select>
      </div>}
      {q.isError && !q.data ? <p role="alert">Could not load orders. <Button onClick={()=>q.refetch()}>Retry</Button></p> :
        !q.data ? <p className="sd-pad" role="status">Loading orders…</p> :
        !orders.length ? <EmptyState icon={ShoppingBag} title="No orders yet."><p>Customer orders will appear here after checkout.</p></EmptyState> :
        !visible.length ? <EmptyState icon={ClipboardList} title="No matching orders">
          <Button variant="ghost" onClick={() => { setSearch(""); setStatus("");filter(false); }}>Clear filters</Button></EmptyState> :
        <ul className="sd-list">{visible.map(o => {
          const expanded = selected === o.id;
          return <li key={o.id}>
            <div className="sd-record">
              <div><h3>{purchaser(o)}</h3>{o.items.some(i=>i.designId)&&<strong className="pd-kicker">Personalized</strong>}<p title={"#"+o.id}>#{o.id.slice(-8)} · {new Date(o.createdAt).toLocaleDateString()}</p></div>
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
    </>}
  </section>;
}
