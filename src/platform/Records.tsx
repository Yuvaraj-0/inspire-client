import { FormEvent, useContext, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, ChevronRight, RefreshCw, ChevronLeft } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { planChanged } from "@/lib/planRefresh";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { root, Session, usePlatform, time, platform, title, money } from "./data";
import type { Catalog } from "./Plans";
type Row = { id: string } & Record<string, string | number | boolean | null>;
type Result = { rows: Row[]; count: number; meta?: Row };
const columns: Record<string, string[]> = {
  users: ["email", "access", "status", "createdAt"],
  staff: ["email", "access", "status", "createdAt"],
  customers: ["name", "store", "orders", "createdAt"],
  stores: ["name", "plan", "usage", "orders", "status"],
  products: ["name", "store", "basePrice", "stock", "status"],
  orders: ["id", "store", "buyer", "paymentMethod", "totalAmount", "status"],
  subscriptions: ["userId", "plan", "status", "renewal"],
  payments: ["source", "store", "kind", "mode", "amount", "at"],
  tickets: ["subject", "store", "priority", "status"],
  reviews: ["title", "store", "rating", "moderationStatus"],
  announcements: ["body", "audience", "starts", "ends"],
  operations: ["kind", "reference", "attempts", "status"],
  audit: ["action", "role", "outcome", "createdAt"],
};
const options: Record<string, string[]> = {
  role: ["support", "finance", "analyst", "none"],
  grant: ["basic", "premium"],
  fulfillment: ["processing", "shipped", "out_for_delivery", "delivered", "cancelled"],
  priority: ["urgent", "normal", "low"],
  maintenance: ["on", "off"],
};
const filters: Record<string, string[]> = {
  users: ["active", "suspended"],
  stores: ["active", "suspended"],
  tickets: ["open", "resolved"],
  orders: ["pending", "paid", ...options.fulfillment],
  reviews: ["pending", "published", "hidden"],
  subscriptions: ["active", "cancelled", "pending", "expired"],
  payments: ["capture", "refund", "failed"],
  operations: ["open", "resolved"],
  products: ["low"],
  audit: ["requested", "success", "denied", "failed"],
};
function actions(section: string, r: Row, role: string) {
  if ((role === "support" && section !== "tickets") || !["owner", "support"].includes(role)) return [];
  const map: Record<string, string[]> = {
    users:
      r.access === "owner"
        ? []
        : [
            r.status === "Active" ? "suspend" : "restore",
            "sign-out",
            "role",
            ...(r.access === "user" ? ["recover"] : []),
          ],
    staff: r.access === "owner" ? [] : ["role", "sign-out"],
    stores: [
      "change-plan",
      r.status === "Active" ? "pause-store" : "resume-store",
      ...(r.planSource === "manual" ? [] : ["grant"]),
      ...(r.grantUntil ? ["revoke-grant"] : []),
      "announce",
      ...(r.status === "Suspended" ? ["transfer"] : []),
    ],
    products: [r.status === "Hidden" ? "show" : "hide"],
    orders: ["delivered", "cancelled"].includes(String(r.status)) ? [] : ["fulfillment"],
    subscriptions: r.status === "active" && r.razorpaySubId ? ["cancel-subscription"] : [],
    reviews: [r.platformHidden ? "restore-review" : "hide-review"],
    tickets: ["reply", "note", "priority", "assign", r.status === "open" ? "resolve" : "reopen"],
    announcements: r.disabled ? [] : ["withdraw"],
    operations: r.kind === "subscription-sync" && r.status === "open" ? ["retry"] : [],
  };
  return map[section] || [];
}
function format(key: string, x: Row[string]) {
  if (x === null || x === undefined || x === "") return "—";
  if (typeof x === "boolean") return x ? "Yes" : "No";
  if (typeof x === "number" && ["basePrice", "totalAmount", "amount"].includes(key))
    return money(key === "amount" ? x : Math.round(x * 100));
  if (typeof x === "string" && /^\d{4}-\d\d-\d\dT/.test(x)) return time(x);
  if (["status", "plan", "access", "outcome", "priority", "moderationStatus"].includes(key))
    return <span className={"pill " + String(x).toLowerCase()}>{String(x).replace(/_/g, " ")}</span>;
  return String(x);
}
function PlanFields({ store }: { store: Row }) {
  const choices = usePlatform<Catalog>("/plans");
  const assigned = store.planSource === "manual";
  const automatic = String(store.automaticPlan ?? store.plan);
  const subscription = store.automaticStatus ?? store.planSource;
  return (
    <>
      <input type="hidden" name="scope" value={String(store.ownerId)} />
      <div className="plan-target">
        <strong>{store.name}</strong>
        <span>/s/{store.slug}</span>
        <p>Current access · {store.planName || title(String(store.plan))} {assigned && "(manual)"}</p>
      </div>
      {choices.error && <button type="button" onClick={choices.retry}>Reload plans</button>}
      <label>
        New plan
        <select name="value" required defaultValue="">
          <option value="" disabled>Choose a plan</option>
          {choices.data?.items.filter(p => p.listed).map(({ id: plan, name }) => (
            <option key={plan} value={plan} disabled={assigned && store.plan === plan}>{name}</option>
          ))}
          {assigned && <option value="automatic">Automatic · {title(automatic)}</option>}
        </select>
      </label>
      <p>Manual access takes effect immediately and stays in place until you choose Automatic.
        Existing products stay saved.</p>
      <p className={subscription === "active" ? "plan-warning" : undefined}>
        {subscription === "active" && <strong>Active {title(automatic)} subscription. </strong>}
        This changes access only. Existing Razorpay charges and renewals continue.
      </p>
    </>
  );
}
export default function Records({ section }: { section: string }) {
  const { role, proof, sections } = useContext(Session);
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [row, setRow] = useState<Row>();
  const [action, setAction] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const page = Number(params.get("page") || 1);
  const { data, error: issue, retry } = usePlatform<Result>("/records/" + section + "?" + params);
  function filter(k: string, v: string) {
    const p = new URLSearchParams(params);
    p.delete("page");
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p);
  }
  function select(r?: Row, a = "") {
    setRow(r);
    setAction(a);
    setError("");
    setSaved("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = Object.fromEntries(new FormData(e.currentTarget));
    for (const field of ["starts", "until"]) if (f[field]) f[field] = new Date(String(f[field])).toISOString();
    setBusy(true);
    setError("");
    try {
      await platform("/actions", proof, { action, target: row.id, ...f });
      select();
      if (action === "change-plan") {
        void planChanged(cache);
        setSaved(`${row.name} now uses ${f.value === "automatic" ? "automatic plan selection" : title(String(f.value)) + " access"}. Change recorded in the audit log.`);
      } else setSaved("Change recorded in the audit log.");
      retry();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form
        className="tools"
        onSubmit={(e) => {
          e.preventDefault();
          filter("q", q);
        }}
      >
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search records"
            value={q}
            placeholder="Search by name or ID"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button>Search</button>
        {filters[section] && (
          <select
            aria-label="Status"
            value={params.get("status") || ""}
            onChange={(e) => filter("status", e.target.value)}
          >
            <option value="">All statuses</option>
            {filters[section].map((v) => (
              <option key={v} value={v}>
                {v === "low" ? "Low stock" : title(v)}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Sort"
          value={params.get("sort") || "newest"}
          onChange={(e) => filter("sort", e.target.value)}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setQ("");
            setParams({});
            retry();
          }}
        >
          <RefreshCw size={15} />
          Reset
        </button>
      </form>
      {section === "staff" && (
        <p>
          Grant access from <Link to={root + "/users"}>User accounts</Link>. Role changes end existing sessions.
        </p>
      )}
      {section === "announcements" && (
        <button className="go" onClick={() => select({ id: "platform" }, "announce")}>
          Schedule announcement
        </button>
      )}
      {saved && <p role="status">{saved}</p>}
      {issue ? (
        <p role="alert">
          {issue} <button onClick={retry}>Retry</button>
        </p>
      ) : !data ? (
        <p role="status">Loading records…</p>
      ) : (
        <>
          {data.meta && (
            <section className="sheet">
              <h2>Configuration & health</h2>
              <dl>
                {Object.entries(data.meta).map(([k, v]) => (
                  <div key={k}>
                    <dt>{title(k)}</dt>
                    <dd>{format(k, v)}</dd>
                  </div>
                ))}
              </dl>
              <button onClick={() => select({ id: "platform" }, "maintenance")}>Change maintenance mode</button>
            </section>
          )}
          <section className="sheet">
            <h2>
              {data.count.toLocaleString()} {data.count === 1 ? "record" : "records"}
            </h2>
            {data.rows.length ? (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {columns[section].map((k) => (
                        <th key={k}>{title(k)}</th>
                      ))}
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map((r) => (
                      <tr key={r.id}>
                        {columns[section].map((k) => (
                          <td key={k}>
                            {format(k, k === "plan" && r.planName ? r.planName : r[k])}
                            {section === "stores" && k === "plan" && (
                              <>
                                {r.planSource === "manual" && <small> · Manual</small>}
                                {role === "owner" && <button className="plan-edit" onClick={() => select(r, "change-plan")}>Change plan</button>}
                              </>
                            )}
                          </td>
                        ))}
                        <td>
                          <button onClick={() => select(r)}>
                            View <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No records found.</p>
            )}
            <div className="pager">
              <button disabled={page <= 1} onClick={() => filter("page", String(page - 1))}>
                <ChevronLeft size={15} />
                Previous
              </button>
              Page {page} of {Math.max(1, Math.ceil(data.count / 15))}
              <button disabled={page * 15 >= data.count} onClick={() => filter("page", String(page + 1))}>
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </section>
        </>
      )}
      <Dialog
        open={!!row}
        onOpenChange={(open) => {
          if (!open && !busy) select();
        }}
      >
        <DialogContent className="pa panel">
          {row && (
            <>
              <DialogTitle>{action ? title(action) : "Record details"}</DialogTitle>
              <DialogDescription>Target · {row.id}</DialogDescription>
              {!action ? (
                <>
                  <dl>
                    {Object.entries(row).map(([k, v]) => (
                      <div key={k}>
                        <dt>{title(k)}</dt>
                        <dd>{format(k, v)}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="tools">
                    {sections.includes("orders") && ["stores", "customers", "users"].includes(section) && (
                      <Link
                        to={
                          root +
                          "/orders?" +
                          (section === "stores"
                            ? "store=" + row.id
                            : section === "customers"
                              ? "user=" + row.userId + "&store=" + row.storeId
                              : "user=" + row.id)
                        }
                      >
                        Order history
                      </Link>
                    )}
                    {section === "stores" && sections.includes("products") && (
                      <Link to={root + "/products?store=" + row.id}>Catalog</Link>
                    )}
                    {section === "stores" && <Link to={"/s/" + row.slug}>Storefront</Link>}
                    {actions(section, row, role).map((a) => (
                      <button key={a} onClick={() => select(row, a)}>
                        {title(a)}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <form onSubmit={submit}>
                  {action === "change-plan" && <PlanFields store={row} />}
                  {action === "cancel-subscription" && (
                    <p>Schedule cancellation with the provider at the end of this billing cycle.</p>
                  )}
                  {action === "transfer" && (
                    <p>Ownership will move to the new account. This clears manual access grants.</p>
                  )}
                  {options[action] && (
                    <label>
                      {title(action)}
                      <select required name="value">
                        <option value="">Choose…</option>
                        {options[action].map((x) => (
                          <option value={x} key={x}>
                            {title(x)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {["assign", "transfer"].includes(action) && (
                    <label>
                      New user ID
                      <input name="value" required pattern="[0-9a-f]{24}" />
                    </label>
                  )}
                  {["note", "reply", "announce"].includes(action) && (
                    <label>
                      {action === "note" ? "Internal note" : "Message"}
                      <textarea name="value" required maxLength={1200} />
                    </label>
                  )}
                  {action === "announce" && (
                    <>
                      <label>
                        Audience
                        <select name="scope">
                          <option>all</option>
                          <option>sellers</option>
                          <option>customers</option>
                        </select>
                      </label>
                      <label>
                        Starts in local time
                        <input type="datetime-local" name="starts" required />
                      </label>
                    </>
                  )}
                  {["announce", "grant"].includes(action) && (
                    <label>
                      Ends in local time
                      <input type="datetime-local" name="until" required />
                    </label>
                  )}
                  <label>
                    Reason for this action
                    <input name="reason" required minLength={5} maxLength={240} />
                  </label>
                  <label>
                    Type the exact target ID above to confirm
                    <input name="confirm" autoComplete="off" required pattern={row.id} />
                  </label>
                  {error && <p role="alert">{error}</p>}
                  <button className="go" disabled={busy}>
                    {busy ? "Saving…" : "Confirm " + title(action)}
                  </button>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
