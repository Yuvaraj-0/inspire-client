import { useState } from "react";
import { useData } from "./api";
import { amount } from "@/components/seller/sellerData";
type Person = {
  name: string;
  phone: string;
  email: string;
  inactive: boolean;
  member: boolean;
  consent: boolean;
  value: number;
  purchases: number;
  last: string;
  orders: { date: string; id: string; total: number; status: string; test: boolean }[];
};
export default function Customers() {
  const q = useData<Person[]>("/customers");
  const [term, search] = useState(""),
    [segment, choose] = useState("Everyone");
  const rows = (q.data || []).filter(
    (c) =>
      [c.name, c.email, c.phone].join(" ").toLowerCase().includes(term.toLowerCase()) &&
      (segment === "Everyone" ||
        (segment === "Returning"
          ? c.purchases > 1
          : segment === "Inactive · 90 days"
            ? c.inactive
            : segment === "₹5,000+"
              ? c.value >= 5000
              : segment === "Guests"
                ? !c.member
                : c.consent)),
  );
  return (
    <>
      <div className="px-row">
        <input
          type="search"
          aria-label="Search customers"
          placeholder="Search name, phone or email"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <select value={segment} aria-label="Segment" onChange={(e) => choose(e.target.value)}>
          {["Everyone", "Returning", "Inactive · 90 days", "₹5,000+", "Guests", "Reminder consent"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <p>Guest orders appear separately. Lifetime value excludes cancellations and test payments.</p>
      {!rows.length && <p>{q.error?.message || (q.isLoading ? "Loading…" : "No matching customers.")}</p>}
      {rows.map((c) => (
        <details className="px-box" key={c.orders[0].id}>
          <summary>
            {c.name} · {c.orders.length} orders · {amount(c.value)} ·{" "}
            {c.purchases > 1 ? "Returning" : c.member ? "Member" : "Guest"}
          </summary>
          <p>
            {c.email} · {c.phone}
          </p>
          <p>
            Last order {new Date(c.last).toLocaleDateString()} · Cart reminders {c.consent ? "allowed" : "off"}
          </p>
          {c.orders.map((o) => (
            <p key={o.id}>
              #{o.id.slice(-8)} · {new Date(o.date).toLocaleDateString()} · {o.status} · {amount(o.total)}{" "}
              {o.test && "· Simulation"}
            </p>
          ))}
        </details>
      ))}
    </>
  );
}
