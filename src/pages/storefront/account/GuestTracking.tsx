import {OrderReturns} from "@/returns/OrderReturns";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "react-router-dom";
import { request } from "@/services/api";
import { useShop } from "../Storefront";
import { SaveTracking } from "../TrackingPrompt";
import { Tracking } from "./Tracking";
import type { Purchase } from "./data";
import "./account.css";

type Shipment = Pick<Purchase, "status" | "shipping" | "history" | "createdAt" | "updatedAt">;

export default function GuestTracking() {
  const { store } = useShop();
  const { id } = useParams();
  // The private part stays out of server access logs and links to the courier.
  const { hash, search } = useLocation();
  const key = hash.slice(1);
  const valid = /^[a-f0-9]{24}$/.test(id || "") && /^[a-f0-9]{48}$/.test(key);
  const tracking = useQuery({
    queryKey: ["guest-shipment", store.id, id, key],
    enabled: valid, retry: false, gcTime: 0,
    queryFn: ({ signal }) => request<Shipment>(`/api/public/${store.slug}/orders/${id}/tracking`, {
      method: "POST", body: JSON.stringify({ key }), signal,
    }),
    refetchInterval: q => q.state.data && !["delivered","cancelled"].includes(q.state.data.status) ? 25000 : false,
  });
  return <div className="ca" style={{ display: "block", maxWidth: 840 }}>
    <h1>Track order</h1>
    <p className="my-4 break-all">Order #{id} · {store.name}</p>
    <div className="space-y-4">
      {tracking.data && id && <SaveTracking id={id} receiptKey={key} auto={search === "?save=1"}/>}
      {tracking.data ? <Tracking order={tracking.data} refresh={() => void tracking.refetch()}
        failed={tracking.isError} busy={tracking.isFetching}/> :
        !valid || tracking.isError ? <div className="ca-panel" role="alert">
          <p>Unable to load shipment updates. Use your complete private link or contact the store with your order number.</p>
          {valid && <button className="ca-btn" onClick={() => tracking.refetch()}>Retry</button>}
        </div> : <p role="status">Loading tracking…</p>}
      {id&&tracking.data?.status==="delivered"&&<OrderReturns key={id} id={id} slug={store.slug} guest={store.id}/>}
    </div>
  </div>;
}
