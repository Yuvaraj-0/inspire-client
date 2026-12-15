import { useState } from "react";
import { useSellerData } from "@/components/seller/sellerData";
import { sellerProducts } from "@/services/api";
import { useData, useAction } from "./api";
const empty = () => ({
  code: "",
  value: 10,
  type: "percent",
  minimum: 0,
  maximum: 0,
  limit: 0,
  perCustomer: 0,
  first: false,
  active: false,
  start: new Date().toISOString(),
  end: new Date(Date.now() + 30 * 86400000).toISOString(),
  products: [] as string[],
  categories: [] as string[],
});
type Coupon = ReturnType<typeof empty> & { _id?: string; uses?: number };
export default function Coupons() {
  const [d, set] = useState<Coupon>();
  const q = useData<Coupon[]>("/coupons");
  const products = useSellerData("products", sellerProducts).data || [];
  const { send, busy } = useAction();
  async function save(c: Coupon) {
    const value = Object.fromEntries(Object.keys(empty()).map((k) => [k, c[k as keyof Coupon]]));
    if (await send("/coupons" + (c._id ? "/" + c._id : ""), value, c._id ? "PUT" : "POST")) set(undefined);
  }
  return d ? (
    <form
      className="px-box"
      onSubmit={(e) => {
        e.preventDefault();
        save(d);
      }}
    >
      <h3>Discount rules</h3>
      <p>Use zero for no limit. Leave both lists empty for all items. Dates use Indian Standard Time.</p>
      <div className="px-grid">
        <label>
          Coupon code
          <input required value={d.code} onChange={(e) => set({ ...d, code: e.target.value.toUpperCase() })} />
        </label>
        <label>
          Discount type
          <select value={d.type} onChange={(e) => set({ ...d, type: e.target.value })}>
            <option value="percent">Percentage</option>
            <option value="fixed">Fixed ₹</option>
          </select>
        </label>
        {(["value", "minimum", "maximum", "limit", "perCustomer"] as const).map((k, i) => (
          <label key={k}>
            {["Discount value", "Minimum subtotal ₹", "Maximum discount ₹", "Total uses", "Uses per customer"][i]}
            <input
              type="number"
              required
              step={i >= 3 ? 1 : 0.01}
              min={0}
              value={d[k]}
              onChange={(e) => set({ ...d, [k]: +e.target.value })}
            />
          </label>
        ))}
        {(["start", "end"] as const).map((k) => (
          <label key={k}>
            {k === "start" ? "Starts" : "Expires"}
            <input
              type="datetime-local"
              required
              value={new Date(Date.parse(d[k]) + 19800000).toISOString().slice(0, 16)}
              onChange={(e) => {
                if (e.target.value) set({ ...d, [k]: new Date(e.target.valueAsNumber - 19800000).toISOString() });
              }}
            />
          </label>
        ))}
        {(["products", "categories"] as const).map((k) => (
          <details key={k}>
            <summary>
              Choose {k} ({d[k].length})
            </summary>
            {(k === "products"
              ? products.map((p) => [p.id, p.name])
              : [...new Set(products.map((p) => p.category))].map((c) => [c, c])
            ).map(([id, label]) => (
              <label key={id}>
                <input
                  type="checkbox"
                  checked={d[k].includes(id)}
                  onChange={(e) =>
                    set({ ...d, [k]: e.target.checked ? [...d[k], id] : d[k].filter((v) => v !== id) })
                  }
                />
                {label}
              </label>
            ))}
          </details>
        ))}
      </div>
      <div className="px-row">
        <label>
          <input type="checkbox" checked={d.first} onChange={() => set({ ...d, first: !d.first })} />
          First order only
        </label>
        <label>
          <input type="checkbox" checked={d.active} onChange={() => set({ ...d, active: !d.active })} />
          Active
        </label>
      </div>
      <div className="px-row">
        <button disabled={busy} className="primary">
          Save coupon
        </button>
        <button type="button" onClick={() => set(undefined)}>
          Cancel
        </button>
      </div>
    </form>
  ) : (
    <>
      <div>
        <button className="primary" onClick={() => set(empty())}>
          Create coupon
        </button>
      </div>
      {!q.data?.length && (
        <p>
          {q.error?.message || (q.isLoading ? "Loading…" : "Offer a fixed or percentage discount at checkout.")}
        </p>
      )}
      {q.data?.map((c) => (
        <section className="px-box" key={c._id}>
          <h3>
            {c.code} · {c.value}
            {c.type === "percent" ? "%" : " INR"} off
          </h3>
          <p>
            {c.uses} redemptions · Ends {new Date(c.end).toLocaleString()}
          </p>
          <div className="px-row">
            <button onClick={() => set(c)}>Edit</button>
            <button disabled={busy} onClick={() => save({ ...c, active: !c.active })}>
              {c.active ? "Disable" : "Activate"}
            </button>
          </div>
        </section>
      ))}
    </>
  );
}
