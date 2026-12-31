import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Inbox, Settings2, ChevronRight } from "lucide-react";
import { request } from "@/services/api";
import { statuses } from "./terms";
import { OrderReturns } from "./OrderReturns";
const filters = {
  review: "Pending review",
  exceptions: "Exceptions",
  shipping: "Awaiting shipment",
  received: "Received",
  exchanges: "Exchanges",
  refunds: "Refunds",
  closed: "Closed",
};
type Listing = {
  received: number;
  counts: { _id: string; count: number }[];
  items: { id: string; orderId: string; name: string; remedy: string; status: string; updatedAt: string }[];
};
export default function SellerReturns() {
  const [results, show] = useState<Listing>(),
    [error, fail] = useState(""),
    [search, type] = useState(""),
    [page, go] = useState(1),
    [filter, choose] = useState(""),
    [revision, refresh] = useState(0);
  const [selected, open] = useState<Listing["items"][number]>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        request<Listing>("/api/seller/returns?" + new URLSearchParams({ filter, page: String(page), q: search }), {
          signal: controller.signal,
        })
          .then((data) => {
            if (!controller.signal.aborted) {
              show(data);
              fail("");
            }
          })
          .catch((e) => {
            if (!controller.signal.aborted) fail(e.message);
          }),
      180,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filter, page, search, revision]);
  const total = (key: string) =>
    key === "received"
      ? results?.received || 0
      : results?.counts.reduce((n, c) => (!key || c._id === key ? n + c.count : n), 0) || 0;
  return (
    <div className="rt">
      <div className="rt-top">
        <strong>
          <Inbox size={18} />
          Return requests · {total("")}
        </strong>
        <Link to="/dashboard/website?section=returns">
          <Settings2 size={16} />
          Edit policy
        </Link>
      </div>
      {selected ? (
        <>
          <div className="rt-top">
            <button type="button" onClick={() => open(undefined)}>
              ← All requests
            </button>
            <Link to={"/dashboard/orders?order=" + selected.orderId}>
              Original order #{selected.orderId.slice(-8)}
            </Link>
          </div>
          <OrderReturns admin id={selected.orderId} focus={selected.id} changed={() => refresh((v) => v + 1)} />
        </>
      ) : (
        <>
          {total("") > 0 && (
            <details className="rt-help">
              <summary>First return? Follow these steps</summary>
              <ol>
                <li>Review the original terms, photos, quantity and reason. Ask for information if needed.</li>
                <li>
                  Explain the decision. Give packing and pickup instructions or waive shipping for a product issue.
                </li>
                <li>Inspect the return before restoring stock. Dispatch a reserved exchange separately.</li>
                <li>Record completed COD repayments, or wait for the merchant’s verified online refund.</li>
              </ol>
            </details>
          )}
          <div className="rt-grid">
            <label>
              Find a request
              <input
                type="search"
                maxLength={80}
                placeholder="Item, order or reference"
                value={search}
                onChange={(e) => {
                  type(e.target.value);
                  go(1);
                }}
              />
            </label>
            <label>
              Show
              <select
                value={filter}
                onChange={(e) => {
                  choose(e.target.value);
                  go(1);
                }}
              >
                <option value="">All requests ({total("")})</option>
                {Object.entries(filters).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v} ({total(k)})
                  </option>
                ))}
              </select>
            </label>
          </div>
          {error ? (
            <p role="alert">
              {error} <button onClick={() => refresh((v) => v + 1)}>Retry</button>
            </p>
          ) : !results ? (
            <p role="status">Loading requests…</p>
          ) : !results.items.length ? (
            <p>
              {search || filter
                ? "No matching requests."
                : "Requests appear here after delivery. You can also open a delivered order to help a verified buyer."}
            </p>
          ) : (
            results.items.map((r) => (
              <button key={r.id} className="rt-row" onClick={() => open(r)}>
                <span>
                  <strong>
                    {r.name} · {r.remedy}
                  </strong>
                  <small>
                    #{r.id.slice(-8)} · {new Date(r.updatedAt).toLocaleDateString("en-IN")}
                  </small>
                </span>
                <span className="rt-pill">{statuses[r.status]}</span>
                <ChevronRight size={17} />
              </button>
            ))
          )}
          {(page > 1 || total(filter) > 12) && (
            <div className="rt-actions">
              <button disabled={page === 1} onClick={() => go(page - 1)}>
                Previous
              </button>
              Page {page}
              <button disabled={page * 12 >= total(filter)} onClick={() => go(page + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
