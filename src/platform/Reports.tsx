import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { Users, Store, ShoppingBag, Download, ArrowUpRight, RefreshCw, IndianRupee } from "lucide-react";
import { AreaChart, CartesianGrid, Area, Tooltip, XAxis, YAxis, ResponsiveContainer } from "recharts";
import { useAuth } from "@/context/AuthContext";
import { money, root, api, time, Session, usePlatform } from "./data";
type Totals = Record<string, number>;
type Report = {
  churn: number | null;
  retention: number | null;
  cohortSize: number;
  total: Totals;
  previous: Totals;
  series: (Totals & { date: string })[];
  updated: string;
  first: string;
  users: number;
  customers: number;
  paid: number;
  stores: number;
  paused: number;
  tickets: number;
  mrr: number;
  arr: number;
  mix: { _id: string; count: number; mrr: number }[];
  top: { name: string; _id: string; volume: number; orders: number }[];
  activity: { action: string; createdAt: string }[];
  refundRate: number | null;
  conversion: number | null;
};
const labels = {
  net: "Net subscriptions",
  gross: "Gross subscriptions",
  refunds: "Subscription refunds",
  merchant: "Merchant captures",
  merchantRefunds: "Merchant refunds",
  cod: "COD ordered",
  delivered: "COD delivered",
  orders: "Orders",
  failed: "Failed payments",
  registrations: "Registrations",
  cancelled: "Cancellations",
};
const value = (k: string, n: number) =>
  ["orders", "failed", "registrations", "cancelled"].includes(k) ? n.toLocaleString("en-IN") : money(n);
const pct = (n: number | null) => (n == null ? "Unavailable" : (100 * n).toFixed(1) + "%");
const date = (days = 0) => new Date(Date.now() + 19800000 - days * 86400000).toISOString().slice(0, 10);
export default function Reports({ overview }: { overview: boolean }) {
  const [from, setFrom] = useState(date(29)),
    [to, setTo] = useState(date()),
    [interval, setInterval] = useState("day");
  const [metric, setMetric] = useState(overview ? "registrations" : "net");
  const [issue, setIssue] = useState("");
  const { proof, sections } = useContext(Session);
  const { token } = useAuth();
  const query = new URLSearchParams({ from, to, interval });
  const { data: r, error, retry } = usePlatform<Report>("/report?" + query);
  async function download() {
    try {
      setIssue("");
      const res = await fetch(
        (import.meta.env.VITE_BASE_URL || "http://localhost:3001") + api + "/export?" + query,
        { headers: { Authorization: "Bearer " + token, "X-Platform-Proof": proof }, cache: "no-store" },
      );
      if (!res.ok) throw Error();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = "inspire-" + from + "-" + to + "-paise.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      setIssue("Export failed. Verify your session and retry.");
    }
  }
  const diff = r ? r.total[metric] - r.previous[metric] : 0;
  return (
    <>
      <div className="tools">
        <label>
          From
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} min={from} max={date()} onChange={(e) => setTo(e.target.value)} />
        </label>
        <select aria-label="Group results" value={interval} onChange={(e) => setInterval(e.target.value)}>
          <option value="day">Daily</option>
          <option value="month">Monthly</option>
          <option value="year">Yearly</option>
        </select>
        <button onClick={retry}>
          <RefreshCw size={15} />
          Refresh
        </button>
        <button className="go" disabled={!r} onClick={download}>
          <Download size={16} />
          Export CSV
        </button>
      </div>
      {issue && <p role="alert">{issue}</p>}
      {error ? (
        <p role="alert">
          {error} <button onClick={retry}>Retry</button>
        </p>
      ) : !r ? (
        <p role="status">Loading report…</p>
      ) : (
        <>
          <div className="cards">
            {(overview
              ? ([
                  ["Registered users", r.users, "users", Users],
                  ["Active stores", r.stores, "stores?status=active", Store],
                  ["Orders", r.total.orders, "orders?from=" + from + "&to=" + to, ShoppingBag],
                  ["Net subscriptions", money(r.total.net), "revenue", IndianRupee],
                ] as const)
              : ([
                  ["Gross subscriptions", money(r.total.gross), "payments?status=capture", IndianRupee],
                  ["Refunds", money(r.total.refunds), "payments?status=refund", IndianRupee],
                  ["MRR today", money(r.mrr), "subscriptions?status=active", IndianRupee],
                  ["Paid subscribers", r.paid, "subscriptions?status=active", Users],
                ] as const)
            ).map(([label, n, path, Icon]) => {
              const link = sections.includes(path.split("?")[0]);
              const content = (
                <>
                  <span>
                    <Icon size={17} />
                    {label}
                    {link && <ArrowUpRight size={15} />}
                  </span>
                  <strong>{n}</strong>
                </>
              );
              return link ? (
                <Link key={label} className="sheet" to={root + "/" + path}>
                  {content}
                </Link>
              ) : (
                <section key={label} className="sheet">
                  {content}
                </section>
              );
            })}
          </div>
          <div className="visuals">
            <section className="sheet">
              <div className="tools">
                <h2>Activity</h2>
                <select aria-label="Metric" value={metric} onChange={(e) => setMetric(e.target.value)}>
                  {Object.entries(labels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <strong className="number">{value(metric, r.total[metric])}</strong>{" "}
              <small>
                {diff > 0 ? "+" : ""}
                {value(metric, diff)} vs previous period
              </small>
              <ResponsiveContainer height={225} width="100%">
                <AreaChart data={r.series} margin={{ top: 20, right: 12, left: 0, bottom: 2 }}>
                  <defs>
                    <linearGradient id="paFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7558ef" stopOpacity="0.30" />
                      <stop offset="100%" stopColor="#7558ef" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#dde1ef" />
                  <XAxis
                    dataKey="date"
                    minTickGap={28}
                    tickFormatter={(s) => s.slice(5) || s}
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={60}
                    tickFormatter={(n) => value(metric, n)}
                    fontSize={11}
                  />
                  <Tooltip formatter={(n) => value(metric, Number(n))} />
                  <Area
                    type="linear"
                    isAnimationActive={false}
                    stroke="#6446df"
                    strokeWidth={2.5}
                    dataKey={metric}
                    fill="url(#paFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
              <details>
                <summary>Show data table</summary>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Period</th>
                        <th>{labels[metric as keyof typeof labels]}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.series.map((x) => (
                        <tr key={x.date}>
                          <td>{x.date}</td>
                          <td>{value(metric, x[metric])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
            <section className="sheet">
              <h2>Recurring revenue</h2>
              <small>Verified paid periods today</small>
              <strong className="number">{money(r.mrr)} / mo</strong>
              <dl>
                {["basic", "premium"].map((k) => {
                  const plan = r.mix.find((x) => x._id === k);
                  return (
                    <div key={k}>
                      <dt>
                        {k === "basic" ? "Basic" : "Premium"} · {plan?.count || 0}
                      </dt>
                      <dd>{money(plan?.mrr || 0)}</dd>
                    </div>
                  );
                })}
                <div>
                  <dt>ARR estimate</dt>
                  <dd>{money(r.arr)}</dd>
                </div>
                <div>
                  <dt>Paid share</dt>
                  <dd>{pct(r.conversion)}</dd>
                </div>
                <div>
                  <dt>Refund rate</dt>
                  <dd>{pct(r.refundRate)}</dd>
                </div>
                <div>
                  <dt>Paid retention</dt>
                  <dd>{pct(r.retention)}</dd>
                </div>
                <div>
                  <dt>Paid churn</dt>
                  <dd>{pct(r.churn)}</dd>
                </div>
              </dl>
            </section>
          </div>
          <div className="visuals">
            <section className="sheet">
              <h2>Top stores by order value</h2>
              <small>Excludes cancellations and test checkout</small>
              {!r.top.length ? (
                <p>No qualifying orders in this period.</p>
              ) : (
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Store</th>
                        <th>Orders</th>
                        <th>Order value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.top.map((s) => (
                        <tr key={s._id}>
                          <td>{overview ? <Link to={root + "/orders?store=" + s._id}>{s.name}</Link> : s.name}</td>
                          <td>{s.orders}</td>
                          <td>{money(s.volume)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <section className="sheet">
              <h2>{overview ? "Platform totals" : "Seller activity"}</h2>
              <dl>
                {(overview
                  ? [
                      ["Customer accounts", r.customers, "customers"],
                      ["Stores on hold", r.paused, "stores?status=suspended"],
                      ["Open tickets", r.tickets, "tickets?status=open"],
                      ["Failed payments", r.total.failed, "payments?status=failed"],
                    ]
                  : [
                      ["Merchant captures", money(r.total.merchant)],
                      ["Merchant refunds", money(r.total.merchantRefunds)],
                      ["COD ordered", money(r.total.cod)],
                      ["COD delivered", money(r.total.delivered)],
                    ]
                ).map(([label, n, path]) => (
                  <div key={label}>
                    <dt>{path ? <Link to={root + "/" + path}>{label}</Link> : label}</dt>
                    <dd>{n}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
          {overview && (
            <section className="sheet">
              <h2>Recent activity</h2>
              {r.activity.map((item, i) => (
                <p key={i}>
                  {item.action} · {time(item.createdAt)}
                </p>
              ))}
              <Link to={root + "/audit"}>View audit log →</Link>
            </section>
          )}
          <small>
            Updated {time(r.updated)} IST ·{" "}
            {r.first ? "First verified collection " + time(r.first) : "No verified live subscription payments yet"}
            . CSV amounts are in paise.
          </small>
          <details>
            <summary>How these numbers are calculated</summary>
            <p>
              Dates use India time. Counts of accounts and stores reflect current state. The chart compares an
              equal number of days. Net collections subtract refunds processed in the period. MRR uses verified
              active monthly charges. ARR is twelve times MRR. Delivered COD orders do not establish cash receipt.
              Merchant sales are separate from subscription revenue. Paid share compares paid subscribers with all
              stores. Retention and churn reflect observed paid coverage for the {r.cohortSize} subscribers with
              recorded coverage at the start. Missing history is excluded.
            </p>
          </details>
        </>
      )}
    </>
  );
}
