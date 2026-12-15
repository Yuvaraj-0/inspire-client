import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock3,
  CreditCard,
  LoaderCircle,
  Package,
  PackageCheck,
  Printer,
  RotateCcw,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { getStorefrontProduct } from "@/services/api";
import { useShop, money, lineKey, type CartLine } from "../Storefront";
import { date, useCustomer, useCustomerQuery, type OrderPage, type Purchase, type Status } from "./data";
import { Tracking } from "./Tracking";

import {RatingLabel} from "@/premium/Wishlist";
import {WriteReview} from "@/premium/Reviews";
export function Load({ query }: { query: { error: Error | null; refetch: () => unknown } }) {
  return query.error ? (
    <div className="ca-panel" role="alert">
      {query.error.message}{" "}
      <button className="ca-btn" onClick={() => query.refetch()}>
        Retry
      </button>
    </div>
  ) : (
    <div role="status" className="ca-panel ca-loading">
      Loading…
    </div>
  );
}
const icons = {
  pending: Clock3,
  paid: CreditCard,
  processing: Package,
  shipped: Truck,
  out_for_delivery: Truck,
  delivered: CheckCircle2,
  cancelled: XCircle,
};
function Badge({ status }: { status: Status }) {
  const Icon = icons[status] || Package;
  return (
    <span className={"ca-status " + status}>
      <Icon size={15} />
      {status.replace(/_/g, " ")}
    </span>
  );
}
function method(order: Purchase) {
  if(order.paymentMethod==="simulation"||order.paymentMethod==="razorpay_test")return "Test payment · No charge";
  return order.paymentMethod === "cod"
    ? "Cash on delivery"
    : order.paymentMethod === "razorpay"
      ? "Razorpay"
      : "Payment method unavailable";
}

function BuyAgain({ order }: { order: Purchase }) {
  const { store, root, basket, mergeItems } = useShop();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function buy() {
    setBusy(true);
    setMessage("");
    try {
      const products = await Promise.allSettled(
        order.items.map((i) => getStorefrontProduct(store.slug, i.productId, new AbortController().signal)),
      );
      const ready: CartLine[] = [];
      const notes: string[] = [];
      order.items.forEach((item, i) => {
        const result = products[i];
        if (result.status === "rejected") {
          notes.push(item.name + " could not be loaded.");
          return;
        }
        const p = result.value;
        const variant = p.variants
          .find((v) => v.color === item.color)
          ?.sizes.find((s) => s.size === item.size);
        const line = {
          productId: p.id,
          name: p.name,
          color: item.color || "",
          size: item.size || "",
          price: variant?.price ?? p.basePrice,
          quantity: item.quantity,
        };
        const required = [...basket.lines, ...ready]
          .filter((l) => lineKey(l) === lineKey(line))
          .reduce((n, l) => n + l.quantity, item.quantity);
        if (
          ((p.variants.length || item.color || item.size) && !variant) ||
          (variant && variant.stock < required)
        ) {
          notes.push(p.name + " is unavailable in this option or quantity.");
          return;
        }
        if (item.price !== line.price) notes.push(p.name + " now costs " + money(line.price) + ".");
        ready.push(line);
      });
      if (ready.length) {
        mergeItems(ready);
        toast.success("Added to cart");
      }
      setMessage([ready.length ? "Cart updated." : "No items added.", ...notes].join(" "));
    } catch {
      setMessage("Could not update your cart. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="ca-btn" disabled={busy} onClick={buy}>
        {busy ? <LoaderCircle className="animate-spin" /> : <RotateCcw />}Buy again
      </button>
      {message && (
        <div className="w-full" role="status">
          {message}{" "}
          <Link className="ca-link" to={root + "/cart"}>
            View cart
          </Link>
        </div>
      )}
    </>
  );
}

function Items({ order }: { order: Purchase }) {
  return (
    <ul>
      {order.items.map((item, i) => (
        <li className="ca-item" key={i}>
          <div>{item.image ? <img src={item.image} alt="" /> : <Package size={25} />}</div>
          <div>
            <b>{item.name}</b> <RatingLabel id={item.productId}/>
            <p>{[item.color, item.size].filter(Boolean).join(" · ")}</p>
            <p>
              {item.quantity} × {money(item.price)}
            </p>
          </div>
          <b>{money(item.lineAmount ?? item.price * item.quantity)}</b>
          {order.status==="delivered"&&order.items.findIndex(line=>line.productId===item.productId)===i&&<WriteReview product={item.productId} order={order.id}/>}
        </li>
      ))}
    </ul>
  );
}
export function OrderCard({ order }: { order: Purchase }) {
  const { path } = useCustomer();
  const href = path + "/orders/" + order.id;
  return (
    <article className="ca-panel ca-order">
      <div className="ca-row">
        <div>
          <b>Order #{order.id.slice(-8)}</b>
          <p>{date(order.createdAt)}</p>
        </div>
        <Badge status={order.status} />
      </div>
      <Items order={order} />
      <div className="ca-row">
        <span>{method(order)}</span>
        <strong>Total {money(order.totalAmount)}</strong>
      </div>
      <div className="ca-actions">
        <Link className="ca-btn" to={href}>
          View details
        </Link>
        {order.status !== "cancelled" && (
          <Link className="ca-btn primary" to={href + "/track"}>
            <Truck />
            Track order
          </Link>
        )}
        {!!order.items.length && <BuyAgain order={order} />}
      </div>
    </article>
  );
}

const filters = [
  ["", "All orders"],
  ["active", "Active"],
  ["delivered", "Delivered"],
  ["cancelled", "Cancelled"],
];
export function Orders() {
  const [params, setParams] = useSearchParams();
  const { root } = useShop();
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  const day = params.get("date") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }
  const args = new URLSearchParams(params);
  args.delete("date");
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const start = new Date(day + "T00:00:00");
    if (!isNaN(start.getTime())) {
      args.set("from", start.toISOString());
      start.setDate(start.getDate() + 1);
      args.set("until", start.toISOString());
    }
  }
  const query = useCustomerQuery<OrderPage>("/orders?" + args);
  return (
    <>
      <header>
        <h1>My orders</h1>
        <p>View your purchases and track your deliveries.</p>
      </header>
      <div className="ca-actions ca-tabs">
        {filters.map(([key, label]) => (
          <button
            className="ca-btn"
            key={key}
            aria-pressed={status === key}
            onClick={() => change("status", key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ca-filters">
        <label>
          <Search size={18} />
          <input
            type="search"
            aria-label="Search orders"
            maxLength={100}
            placeholder="Order number or product"
            value={search}
            onChange={(e) => change("search", e.target.value)}
          />
        </label>
        <input
          aria-label="Order date"
          type="date"
          value={day}
          onChange={(e) => change("date", e.target.value)}
        />
        <select
          aria-label="Sort orders"
          value={params.get("sort") || "newest"}
          onChange={(e) => change("sort", e.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        {params.size > 0 && (
          <button className="ca-link" onClick={() => setParams({})}>
            Clear filters
          </button>
        )}
      </div>
      {!query.data ? (
        <Load query={query} />
      ) : (
        <>
          {query.data.orders.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
          {!query.data.orders.length && (
            <div className="ca-panel ca-empty">
              <PackageCheck />
              <h2>{params.size ? "No matching orders" : "No orders yet"}</h2>
              <Link className="ca-btn" to={root + "/products"}>
                Browse products
              </Link>
            </div>
          )}
          {(page > 1 || query.data.more) && (
            <div className="ca-row">
              <button
                className="ca-btn"
                disabled={page === 1}
                onClick={() => change("page", String(page - 1))}
              >
                Previous
              </button>
              Page {page}
              <button
                className="ca-btn"
                disabled={!query.data.more}
                onClick={() => change("page", String(page + 1))}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}

export function Detail({ tracking = false }: { tracking?: boolean }) {
  const { id } = useParams();
  const { root, website } = useShop();
  const { path } = useCustomer();
  const query = useCustomerQuery<Purchase>(
    "/orders/" + encodeURIComponent(id || "") + (tracking ? "/tracking" : ""),
    tracking,
  );
  const order = query.data;
  const back = (
    <Link className="ca-link" to={path + "/orders"}>
      <ArrowLeft size={16} /> My orders
    </Link>
  );
  if (!order)
    return (
      <>
        {back}
        <Load query={query} />
      </>
    );
  const address = order.address;
  const href = path + "/orders/" + order.id;
  const contact = website.contact;
  const subtotal =
    order.items.reduce((sum, i) => sum + Math.round((i.lineAmount ?? i.price * i.quantity) * 100), 0) / 100;
  return (
    <>
      {back}
      <header className="ca-row">
        <div>
          <h1>{tracking ? "Track order" : "Order details"}</h1>
          <p>
            #{order.id} · {date(order.createdAt, true)}
          </p>
        </div>
        <Badge status={order.status} />
      </header>
      {tracking ? (
        <Tracking
          order={order}
          refresh={() => query.refetch()}
          busy={query.isFetching}
          failed={query.isError}
        />
      ) : (
        <div className="ca-actions">
          <Link className="ca-btn primary" to={href + "/track"}>
            <Truck />
            Track order
          </Link>
          <button className="ca-btn" onClick={() => window.print()}>
            <Printer />
            Print order summary
          </button>
          {!!order.items.length && <BuyAgain order={order} />}
        </div>
      )}
      <section className="ca-panel">
        <h2>Purchased items</h2>
        <Items order={order} />
      </section>
      <div className="ca-grid">
        <section className="ca-panel">
          <h2>Delivery address</h2>
          {address ? (
            <>
              <b>{address.name}</b>
              <p>
                {[address.address, address.landmark, address.city, address.state, address.pincode]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <p>{[address.phone1, address.phone2].filter(Boolean).join(" / ")}</p>
              <p>{order.email}</p>
              {address.deliveryInstructions && <p>Instructions · {address.deliveryInstructions}</p>}
            </>
          ) : (
            <p>Address unavailable</p>
          )}
        </section>
        <section className="ca-panel">
          <h2>Payment summary</h2>
          <p className="ca-link">
            <Banknote size={18} />
            {method(order)}
          </p>
          <p>
            {["simulation","razorpay_test"].includes(order.paymentMethod||"")?"Test checkout completed":order.paid
              ? "Paid"
              : order.paymentMethod === "cod" && !["delivered", "cancelled"].includes(order.status)
                ? "Due on delivery"
                : "Payment status unavailable"}
          </p>
          {!!order.items.length && (
            <div className="ca-row">
              Subtotal <span>{money(subtotal)}</span>
            </div>
          )}
          {order.discount&&<div className="ca-row">{order.discount.code} <span>−{money(order.discount.amount)}</span></div>}
          <div className="ca-row">
            <b>Total</b>
            <b>{money(order.totalAmount)}</b>
          </div>
        </section>
      </div>
      <div className="ca-actions">
        {tracking && (
          <Link className="ca-btn" to={href}>
            View details
          </Link>
        )}
        {contact?.enabled && (contact.email || contact.phone || contact.address || contact.mapLink) && (
          <Link className="ca-btn" to={root + "/contact"}>
            Contact store
          </Link>
        )}
        <Link className="ca-btn" to={root + "/products"}>
          Continue shopping
        </Link>
      </div>
    </>
  );
}
