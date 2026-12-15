import { useState } from "react";
import { BarChart, Bar, Tooltip, XAxis, ResponsiveContainer } from "recharts";
import { useData } from "./api";
import { amount } from "@/components/seller/sellerData";
type Series = { name: string; value: number }[];
type Stats = {
  gross: number;
  previous: number;
  previousRevenue: number;
  paid: number;
  count: number;
  cancelled: number;
  tests: number;
  average: number;
  savings: number;
  wishes: number;
  customers: number;
  repeat: number;
  products: (Series[number] & { id: string; units: number; days: Record<string, number> })[];
  daily: Series;
  monthly: Series;
  trend: Series;
  categories: Series;
  methods: Series;
  coupons: Series;
};
const date = (ago = 0) => new Date(Date.now() + 19800000 - ago * 86400000).toISOString().slice(0, 10);
function chart(title: string, rows: Series) {
  return (
    <section key={title} className="px-box">
      <h3>{title}</h3>
      {!rows.length ? (
        <p>No matching activity</p>
      ) : (
        <ResponsiveContainer width="100%" height={190}>
          <BarChart data={rows}>
            <XAxis dataKey="name" fontSize={10} tickFormatter={(v) => String(v).slice(0, 12)} />
            <Tooltip />
            <Bar dataKey="value" fill="#6954da" radius={[5, 5, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </section>
  );
}
function download(rows: (number | string)[][]) {
  const cell = (v: number | string) =>
    '"' +
    String(v)
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  const url = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "sales.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Analytics() {
  const [from, start] = useState(date(29)),
    [to, end] = useState(date()),
    [selected, select] = useState("");
  const q = useData<Stats>("/analytics?from=" + from + "&to=" + to);
  const d = q.data;
  const metrics = d
    ? Object.entries({
        "Gross sales": d.gross,
        "Confirmed revenue": d.paid,
        "Orders excluding cancellations": d.count,
        "Average order": d.average,
        "Identified buyers": d.customers,
        "Repeat buyers": d.repeat,
        Cancelled: d.cancelled,
        Discounts: d.savings,
        "Saved items": d.wishes,
      })
    : [];
  const current = d?.products.find((p) => p.id === selected);
  return (
    <>
      <div className="px-box">
        <div className="px-row">
          {[1, 7, 30, 90, 365].map((n) => (
            <button
              key={n}
              onClick={() => {
                end(date());
                start(n === 365 ? date().slice(0, 4) + "-01-01" : date(n - 1));
              }}
            >
              {n === 365 ? "This year" : n === 1 ? "Today" : n + " days"}
            </button>
          ))}
        </div>
        <div className="px-row">
          <label>
            From · IST
            <input type="date" value={from} onChange={(e) => start(e.target.value)} />
          </label>
          <label>
            To · IST
            <input type="date" value={to} onChange={(e) => end(e.target.value)} />
          </label>
          {d && (
            <button
              className="primary"
              onClick={() =>
                download([
                  ["Period", from, to],
                  ...metrics,
                  ["Product", "Units", "Gross INR"],
                  ...d.products.map((p) => [p.name, p.units, p.value]),
                  ["Day", "Sales INR"],
                  ...d.daily.map((p) => [p.name, p.value]),
                ])
              }
            >
              Export CSV
            </button>
          )}
        </div>
      </div>
      {q.error ? (
        <p role="alert">{q.error.message}</p>
      ) : !d ? (
        <div role="status" className="px-box motion-safe:animate-pulse h-44">
          Calculating…
        </div>
      ) : (
        <>
          <p>
            Excludes {d.tests} simulated or test orders. Confirmed revenue excludes unpaid COD. Previous period
            gross {amount(d.previous)} · paid {amount(d.previousRevenue)}.
          </p>
          <div className="px-grid">
            {metrics.map(([k, v], i) => (
              <div className="px-box" key={k}>
                <small>{k}</small>
                <h3>{[0, 1, 3, 7].includes(i) ? amount(v) : v}</h3>
                {i < 2 && <small>Change {amount(v - (i ? d.previousRevenue : d.previous))}</small>}
              </div>
            ))}
          </div>
          {!d.count ? (
            <p>No sales for this period.</p>
          ) : (
            <>
              <div className="px-charts">
                {chart("Daily gross · ₹", d.daily)}
                {chart("Confirmed by month · ₹", d.monthly)}
                {chart("Orders", d.trend)}
                {chart("Units by category", d.categories)}
                {chart("Payment methods", d.methods)}
                {chart("Coupon savings · ₹", d.coupons)}
              </div>
              <h3>Product performance</h3>
              {d.products.map((p) => (
                <button key={p.id} onClick={() => select(p.id)}>
                  {p.name} · {p.units} units · {amount(p.value)}
                </button>
              ))}
              {current &&
                chart(
                  current.name + " · units",
                  Object.entries(current.days).map(([name, value]) => ({ name, value })),
                )}
            </>
          )}
        </>
      )}
    </>
  );
}
