import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeftRight, ChevronDown, PackageCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { request, ApiError } from "@/services/api";
import { unlock, revoke } from "./access";
import { charge, reasons, timing, statuses, type Policy, type Reason } from "./terms";
import { PolicyDetails } from "./policy";

type Variant = { size: string; color: string };
type Line = Variant & {
  lineId: string;
  name: string;
  price: number;
  image?: string;
  quantity: number;
  available: number;
  until?: string;
  swapUntil?: string;
  canReturn: boolean;
  canExchange: boolean;
  review: boolean;
  unit: number | null;
  extra: number;
  options: (Variant & { stock: number; id: string })[];
};
type Activity = {
  role: string;
  action: string;
  at: string;
  message?: string;
  amount?: number;
  method?: string;
  reference?: string;
  quantity?: number;
  note?: string;
  shipment?: { courier: string; number: string; url?: string };
  restock?: boolean;
  verified?: boolean;
};
type Case = {
  id: string;
  version: number;
  lineId: string;
  name: string;
  reason: Reason;
  units: number;
  requested: number;
  remedy: string;
  replacement?: Variant;
  photos: string[];
  history: Activity[];
  gross: number;
  value: number | null;
  fee: number;
  net: number | null;
  paid: number;
  status: string;
  estimate?: string[];
  returnless?: boolean;
  receivedAt?: string;
};
type Details = {
  orderId: string;
  method: string;
  test: boolean;
  policy?: Policy;
  text?: string;
  lines: Line[];
  cases: Case[];
};
type Send = (data: Record<string, unknown>, files?: File[]) => void;
const labels = { ...reasons, size: "Wrong size", mind: "Changed my mind", other: "Other" };
const issues = ["damaged", "defective", "wrong", "missing"];
const costs = (p: Policy | undefined, r: Reason) =>
  p?.shipping[issues.includes(r) ? (r as "damaged" | "defective" | "wrong" | "missing") : "standard"];
const money = (n: number | null) =>
  n === null ? "Review required" : (n / 100).toLocaleString("en-IN", { currency: "INR", style: "currency" });
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
const variant = (v: Variant) => [v.color, v.size].filter(Boolean).join(" / ");
const actions: Record<string, string> = {
  info: "Ask for information",
  reject: "Reject request",
  approve: "Approve request",
  cancel: "Cancel approval",
  offer: "Offer a refund",
  accept: "Accept refund instead",
  decline: "Keep exchange request",
  withdraw: "Withdraw request",
  ship: "Add return tracking",
  receive: "Receive & inspect",
  dispatch: "Ship replacement",
  deliver: "Mark replacement delivered",
  refund: "Record repayment",
  track: "Track external refund",
  reply: "Send more information",
  create: "Request submitted",
  confirmed: "Refund confirmed",
  failed: "Refund failed",
  note: "Private note",
};
const method = (d: Details) =>
  d.method === "cod"
    ? "Cash on delivery"
    : d.method === "simulation"
      ? "Simulation"
      : d.method === "unknown"
        ? "Contact store"
        : "Razorpay";
function options(c: Case, admin: boolean, d: Details) {
  if (!admin) {
    if (c.status === "approved") return ["ship"];
    if (c.status === "info") return ["reply", "withdraw"];
    if (c.status === "offer") return ["accept", "decline", "withdraw"];
    if (c.status === "requested") return ["withdraw"];
    return [];
  }
  switch (c.status) {
    case "requested":
      return ["approve", "info", ...(c.remedy === "exchange" ? ["offer"] : []), "reject"];
    case "info":
    case "offer":
      return ["reject"];
    case "approved":
      return ["ship", "receive", "cancel"];
    case "transit":
      return ["receive"];
    case "replacement":
      return c.receivedAt ? ["dispatch"] : ["dispatch", "cancel"];
    case "dispatched":
      return ["deliver"];
    case "failed":
    case "partial":
    case "waiting":
      return ["track"];
    case "refund":
      return d.method === "unknown" ? [] : ["cod", "simulation"].includes(d.method) ? ["refund"] : ["track"];
    default:
      return [];
  }
}
function FilePreview({ file, remove }: { file: File; remove: () => void }) {
  const [src, set] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div>
      <img src={src} alt={file.name} />
      <button type="button" onClick={remove}>
        Remove
      </button>
    </div>
  );
}
function Photos({ files, set, limit = 5 }: { files: File[]; set: (v: File[]) => void; limit?: number }) {
  const [error, show] = useState("");
  if (!limit) return null;
  return (
    <div>
      <label>
        Photos (optional) · up to {limit}, 5 MB each
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => {
            const next = [...files, ...Array.from(e.target.files || [])];
            e.target.value = "";
            if (
              next.length > limit ||
              next.some((f) => f.size > 5242880 || !["image/jpeg", "image/png", "image/webp"].includes(f.type))
            )
              return show("Check the number, size and format. Choose JPEG, PNG or WebP.");
            set(next);
            show("");
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="rt-photos">
        {files.map((file, i) => (
          <FilePreview file={file} key={i} remove={() => set(files.filter((_, j) => i !== j))} />
        ))}
      </div>
      <small>Visible to you and the store. Leave out identity documents and payment details.</small>
    </div>
  );
}
function Breakdown({
  gross,
  value,
  fee,
  swap,
}: {
  gross: number;
  value: number | null;
  fee: number;
  swap: boolean;
}) {
  return (
    <div className="rt-break">
      <span>
        Items <b>{money(gross)}</b>
      </span>
      {value !== null && value !== gross && (
        <span>
          Discount <b>−{money(gross - value)}</b>
        </span>
      )}
      <span>
        Shipping deduction <b>{money(fee)}</b>
      </span>
      <span>
        {swap ? "Exchange value" : "Net refund"} <b>{money(value === null ? null : value - fee)}</b>
      </span>
    </div>
  );
}
function NewRequest({
  line: l,
  problem,
  details: d,
  admin,
  send,
  close,
}: {
  line: Line;
  problem: boolean;
  details: Details;
  admin: boolean;
  send: Send;
  close: () => void;
}) {
  const [qty, count] = useState(1),
    [reason, choose] = useState<Reason>(problem ? "damaged" : "mind");
  const [swap, replace] = useState(!l.canReturn && !problem && !l.review),
    [option, pick] = useState("");
  const [files, set] = useState<File[]>([]);
  const value = l.unit === null ? null : l.unit * qty + Math.min(qty, l.extra);
  const shipping = costs(d.policy, reason);
  const fee = shipping?.payer === "deduction" && !swap ? Math.min(value || 0, Math.round(shipping.fee * 100)) : 0;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send(
      {
        lineId: l.lineId,
        quantity: qty,
        remedy: swap ? "exchange" : "refund",
        reason,
        message: form.get("message"),
        ...(swap && option && { replacement: option }),
        ...(admin && { verified: true }),
      },
      files,
    );
  }
  return (
    <form className="rt-form" onSubmit={submit}>
      <strong>{problem ? "Report a problem" : "Return or exchange"}</strong>
      <div className="rt-grid">
        <label>
          Quantity
          <input
            type="number"
            min={1}
            max={l.available}
            required
            value={qty || ""}
            onChange={(e) => {
              count(Number(e.target.value));
              pick("");
            }}
          />
        </label>
        <label>
          Request
          <select value={swap ? "exchange" : "refund"} onChange={(e) => replace(e.target.value === "exchange")}>
            {(problem || l.review || l.canReturn) && <option value="refund">Refund</option>}
            {(problem || l.review || l.canExchange) && <option value="exchange">Exchange</option>}
          </select>
        </label>
      </div>
      {swap && (
        <label>
          Replacement · same price only
          <select value={option} onChange={(e) => pick(e.target.value)}>
            <option value="">Ask seller to review availability</option>
            {l.options.map((v) => (
              <option key={v.id} disabled={v.stock < qty} value={v.id}>
                {variant(v) ? variant(v) + " · " + v.stock + " available" : "Same product"}
              </option>
            ))}
          </select>
        </label>
      )}
      {swap && !option && (
        <small>Without a matching variant the seller can offer a refund. You choose whether to accept.</small>
      )}
      <label>
        Reason
        <select value={reason} onChange={(e) => choose(e.target.value as Reason)}>
          {(problem ? issues : ["mind", "size", "other"]).map((k) => (
            <option key={k} value={k}>
              {labels[k as Reason]}
            </option>
          ))}
        </select>
      </label>
      <label>
        What happened?
        <textarea
          name="message"
          maxLength={800}
          required
          rows={3}
          placeholder="Tell the store what needs attention."
        />
      </label>
      <Photos files={files} set={set} />
      <strong>Estimate · {method(d)}</strong>
      <Breakdown gross={Math.round(l.price * 100) * qty} value={value} fee={fee} swap={swap} />
      <small>
        {reason === "missing"
          ? "No shipment needed."
          : shipping
            ? charge(shipping, swap) + ". Wait for approval before shipping."
            : "Contact seller for review."}{" "}
        {!swap && d.policy && timing(d.policy)}
      </small>
      {admin && (
        <label className="rt-check">
          <input type="checkbox" required />I independently verified the buyer and their request using the original
          order contact.
        </label>
      )}
      <div className="rt-actions">
        <button className="rt-primary">Submit request</button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function ActionForm({
  action: a,
  c,
  d,
  admin,
  send,
  close,
}: {
  action: string;
  c: Case;
  d: Details;
  admin: boolean;
  send: Send;
  close: () => void;
}) {
  const [files, set] = useState<File[]>([]);
  const message = ["approve", "info", "reject", "cancel", "reply", "offer", "receive"].includes(a);
  const [qty, count] = useState(c.requested);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const data: Record<string, unknown> = Object.fromEntries(form.entries());
    delete data[""];
    if (a === "approve") {
      data.quantity = qty;
      data.returnless = c.reason === "missing" || form.has("returnless");
    }
    if (a === "receive") data.restock = form.has("restock");
    if (a === "refund") {
      data.collected = true;
      data.repaid = true;
      if (d.method === "simulation") data.method = "Simulation";
    }
    send({ version: c.version, ...data }, files);
  }
  return (
    <form className="rt-form" onSubmit={submit}>
      <strong>{actions[a]}</strong>
      {a === "approve" && (
        <>
          <label>
            Approved quantity (of {c.requested})
            <input
              type="number"
              min={1}
              max={c.requested}
              required
              value={qty || ""}
              onChange={(e) => count(+e.target.value)}
            />
          </label>
          {c.reason === "missing" ? (
            <small>No return required for a missing item.</small>
          ) : (
            issues.includes(c.reason) && (
              <label className="rt-check">
                <input type="checkbox" name="returnless" />
                Resolve without shipping back
              </label>
            )
          )}
          {c.remedy === "exchange" && !c.replacement && (
            <p role="alert">No matching stock selected. Offer a refund for the buyer to accept.</p>
          )}
        </>
      )}
      {message && (
        <label>
          {a === "reply" ? "Your message" : a === "receive" ? "Inspection result" : "Reason for the buyer"}
          <textarea
            name="message"
            required
            maxLength={800}
            rows={3}
            placeholder={
              a === "approve"
                ? "Include packing or pickup instructions. Explain any declined units."
                : "Give a clear explanation."
            }
          />
        </label>
      )}
      {a === "reply" && <Photos files={files} set={set} limit={5 - c.photos.length} />}
      {a === "receive" && !issues.includes(c.reason) && d.lines.find((l) => l.lineId === c.lineId)?.size && (
        <label className="rt-check">
          <input type="checkbox" name="restock" />
          Inspected, correct and resellable · restore {c.units} to stock
        </label>
      )}
      {["ship", "dispatch"].includes(a) && (
        <>
          <label>
            Courier
            <input name="courier" maxLength={80} required />
          </label>
          <label>
            Tracking number
            <input name="number" maxLength={100} required />
          </label>
          <label>
            Tracking link (optional)
            <input type="url" name="url" placeholder="https://" maxLength={512} />
          </label>
        </>
      )}
      {a === "refund" && (
        <>
          <p>This logs {money(c.net)}. No money will be sent.</p>
          {d.method === "cod" && (
            <label>
              Repayment method
              <select name="method">
                <option>Cash</option>
                <option>UPI</option>
                <option>Bank transfer</option>
              </select>
            </label>
          )}
          <label>
            Receipt reference · last four characters only
            <input name="last4" required maxLength={4} pattern="[a-zA-Z0-9]{4}" />
          </label>
          <label className="rt-check">
            <input type="checkbox" required />
            {d.test ? "Simulated payment and refund only" : "I collected payment and already repaid the buyer."}
          </label>
        </>
      )}
      {a === "track" && (
        <>
          <p>
            Use the original merchant account. Include returnCaseId {c.id} in the refund notes. The status changes
            only after verification.
          </p>
          <label>
            External refund reference
            <input required name="reference" placeholder="rfnd_…" maxLength={105} />
          </label>
        </>
      )}
      {admin && (
        <label>
          Private staff note{a !== "note" && " (optional)"}
          <textarea name="note" rows={2} required={a === "note"} maxLength={800} />
        </label>
      )}
      <div className="rt-actions">
        <button className="rt-primary">Confirm {actions[a].toLowerCase()}</button>
        <button type="button" onClick={close}>
          Back
        </button>
      </div>
    </form>
  );
}
function Evidence({ path, headers, index }: { path: string; headers: HeadersInit; index: number }) {
  const [src, show] = useState(""),
    [error, fail] = useState(false);
  return src ? (
    <a download={"photo-" + index + ".webp"} href={src}>
      <img alt={"Evidence " + index + " · download"} src={src} />
    </a>
  ) : (
    <button
      type="button"
      onClick={async () => {
        try {
          show((await request<{ image: string }>(path, { headers })).image);
        } catch {
          fail(true);
        }
      }}
    >
      {error ? "Retry" : "View"} photo {index}
    </button>
  );
}
function CaseCard({
  c,
  d,
  admin,
  path,
  headers,
  mutate,
}: {
  c: Case;
  d: Details;
  admin: boolean;
  path: string;
  headers: HeadersInit;
  mutate: (a: string, data: object, f?: File[]) => void;
}) {
  const [action, select] = useState("");
  const l = d.lines.find((l) => l.lineId === c.lineId)!;
  const choices = options(c, admin, d);
  const swap = c.remedy === "exchange";
  const shipping = costs(d.policy, c.reason);
  return (
    <article className="rt-card">
      <div className="rt-top">
        <strong>
          {[c.name, variant(l)].filter(Boolean).join(" · ")} · {c.units || c.requested} ×{" "}
          {money(Math.round(l.price * 100))}
        </strong>
        <span className="rt-pill">{statuses[c.status]}</span>
      </div>
      <small>#{c.id}</small>
      <p>
        {labels[c.reason]} · {swap ? "Exchange" : "Refund"}{" "}
        {c.replacement && "→ " + (variant(c.replacement) || "Same product")}
      </p>
      {c.units > 0 && c.units !== c.requested && (
        <p>
          Approved {c.units} of {c.requested}. See the decision below.
        </p>
      )}
      <Breakdown gross={c.gross} value={c.value} fee={c.fee} swap={swap} />
      {!swap && (
        <p>
          {method(d)} · {d.method === "cod" ? "Seller-reported" : "Confirmed"} {money(c.paid)}
          {d.test && " · Test only"}
        </p>
      )}
      {c.estimate && (
        <small>Processing estimate · {c.estimate.map(date).join(" – ")}. Bank time is separate.</small>
      )}
      {c.status === "approved" && (
        <p>
          {charge(shipping, swap)}. {d.policy?.instructions} {d.policy?.packaging} {d.policy?.address}
        </p>
      )}
      {c.status === "offer" && (
        <p>The replacement could not be reserved. A refund needs your consent. {charge(shipping)}.</p>
      )}
      {c.returnless && <p>No return shipment needed.</p>}
      <div className="rt-photos">
        {c.photos.map((id, i) => (
          <Evidence key={id} index={i + 1} path={path + "/" + c.id + "/photos/" + id} headers={headers} />
        ))}
      </div>
      <ol className="rt-timeline">
        {c.history.map((h, i) => (
          <li key={i}>
            <small>
              {new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · {h.role}
            </small>
            <strong>
              {h.verified
                ? "Verified buyer request"
                : (
                    {
                      approve: "Approved",
                      receive: "Received & inspected",
                      reject: "Rejected",
                      ship: "Return sent",
                      dispatch: "Replacement dispatched",
                      deliver: "Replacement delivered",
                      refund: "Repayment recorded",
                      reply: "Information sent",
                      withdraw: "Withdrawn",
                      offer: "Refund offered",
                      accept: "Refund accepted",
                      decline: "Offer declined",
                      info: "Information requested",
                      cancel: "Approval cancelled",
                      track: "Awaiting confirmation",
                    } as Record<string, string>
                  )[h.action] || actions[h.action]}
            </strong>
            {h.message && <p>{h.message}</p>}
            {h.restock && <p>Restocked after inspection</p>}
            {h.amount !== undefined && h.amount !== null && (
              <p>
                {money(h.amount)} {h.method} {h.reference}
              </p>
            )}
            {h.shipment && (
              <p>
                {h.shipment.courier} · {h.shipment.number}{" "}
                {h.shipment.url && (
                  <a href={h.shipment.url} target="_blank" rel="noreferrer">
                    Track parcel
                  </a>
                )}
              </p>
            )}
            {h.note && <p className="rt-note">Private · {h.note}</p>}
          </li>
        ))}
      </ol>
      {action ? (
        <ActionForm
          action={action}
          admin={admin}
          d={d}
          c={c}
          close={() => select("")}
          send={(body, f) => mutate("/" + c.id + "/" + action, body, f)}
        />
      ) : (
        <div className="rt-actions">
          {[...choices, ...(admin ? ["note"] : [])].map((a, i) => (
            <button
              type="button"
              key={a}
              data-return-action={a}
              className={i === 0 && a !== "note" ? "rt-primary" : ""}
              onClick={() => select(a)}
            >
              {actions[a]}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export function OrderReturns({
  id,
  slug,
  guest,
  admin = false,
  focus,
  changed,
}: {
  id: string;
  slug?: string;
  guest?: string;
  admin?: boolean;
  focus?: string;
  changed?: () => void;
}) {
  const path = admin
    ? "/api/seller/returns/orders/" + id
    : "/api/public/" + slug + (guest ? "" : "/account") + "/orders/" + id + "/returns";
  const [session, access] = useState(""),
    [data, update] = useState<Details>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, open] = useState<{ line: string; problem: boolean }>();
  const pending = useRef(false),
    attempt = useRef({ key: "", id: "" });
  const headers: HeadersInit = session ? { Authorization: "Return " + session } : {};
  const [reload, refresh] = useState(0);
  useEffect(() => {
    if (guest && !session) return;
    const controller = new AbortController();
    request<Details>(path, {
      signal: controller.signal,
      headers: session ? { Authorization: "Return " + session } : {},
    })
      .then((d) => {
        if (!controller.signal.aborted) {
          update(d);
          fail("");
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, [path, guest, session, reload]);
  async function authorize() {
    if (!guest || pending.current) return;
    pending.current = true;
    wait(true);
    try {
      access(await unlock(guest, id, path));
      fail("");
    } catch {
      fail(
        "Use the original checkout browser or ask the store to verify your purchase and submit a request. If you linked this order, open My orders.",
      );
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  async function mutate(a: string, input: object, files: File[] = []) {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    fail("");
    setNotice("");
    try {
      const key = JSON.stringify([a, input, files.map((f) => [f.name, f.size, f.lastModified])]);
      if (attempt.current.key !== key) attempt.current = { key, id: crypto.randomUUID() };
      const json = JSON.stringify({ ...input, requestId: attempt.current.id });
      const body = new FormData();
      body.set("data", json);
      files.forEach((file) => body.append("photos", file));
      const result = await request<Details>(path + a, {
        method: "POST",
        headers,
        body: files.length ? body : json,
      });
      attempt.current.key = "";
      update(result);
      open(undefined);
      changed?.();
      setNotice(a ? "Update saved." : "Request submitted · #" + result.cases.at(-1)?.id);
    } catch (e) {
      fail(e instanceof ApiError ? e.message : "Could not save. Check your connection and retry.");
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  return (
    <section className="rt" aria-label="Returns and exchanges">
      <div className="rt-top">
        <strong>
          <ArrowLeftRight size={17} /> Returns & exchanges
        </strong>
        {data && (
          <button type="button" disabled={busy} onClick={() => refresh((n) => n + 1)}>
            <RefreshCw size={15} />
            Refresh
          </button>
        )}
      </div>
      {guest && (!session || error) && (
        <button type="button" disabled={busy} onClick={authorize}>
          <ShieldCheck size={17} />
          Unlock private returns
        </button>
      )}
      {!data && (!guest || session) && !error && <p role="status">Checking items…</p>}
      {data && (
        <fieldset disabled={busy} className="rt-body">
          {data.test && <small>Test order · no money will move</small>}
          <details>
            <summary>
              Terms at purchase <ChevronDown size={15} />
            </summary>
            <PolicyDetails policy={data.policy} />
            <p>{data.text || "Contact seller for review."}</p>
          </details>
          {data.cases
            .filter((c) => !focus || focus === c.id)
            .slice()
            .reverse()
            .map((c) => (
              <CaseCard
                key={c.id + c.version}
                c={c}
                d={data}
                path={path}
                admin={admin}
                headers={headers}
                mutate={mutate}
              />
            ))}
          {data.lines.map((l) => (
            <div className="rt-item" key={l.lineId}>
              <div className="rt-name">
                {l.image && <img src={l.image} alt="" />}
                <div>
                  <b>{l.name}</b> {variant(l)} · {l.quantity} × {money(Math.round(l.price * 100))}
                  <small>
                    {l.review ? (
                      "Contact seller for review"
                    ) : (
                      <>
                        {l.until ? "Return by " + date(l.until) : "No standard return"} ·{" "}
                        {l.swapUntil ? "Exchange by " + date(l.swapUntil) : "No standard exchange"} · IST
                      </>
                    )}
                  </small>
                </div>
              </div>
              {l.available > 0 &&
                !focus &&
                (form?.line === l.lineId ? (
                  <NewRequest
                    key={l.lineId}
                    line={l}
                    problem={form.problem}
                    admin={admin}
                    details={data}
                    close={() => open(undefined)}
                    send={(body, f) => mutate("", body, f)}
                  />
                ) : (
                  <div className="rt-actions">
                    {(l.canReturn || l.canExchange || l.review) && (
                      <button
                        className="rt-primary"
                        type="button"
                        onClick={() => open({ line: l.lineId, problem: false })}
                      >
                        {admin ? "Assist verified buyer" : "Return or exchange"}
                      </button>
                    )}
                    <button type="button" onClick={() => open({ line: l.lineId, problem: true })}>
                      {admin ? "Record buyer issue" : "Report a problem"}
                    </button>
                  </div>
                ))}
            </div>
          ))}
        </fieldset>
      )}
      {guest && session && (
        <details>
          <summary>Private access on this device</summary>
          <p>
            Removing access signs this browser out of returns for this order. You will need the store’s help to
            submit or track a request.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              if (!confirm("Remove private return access for this order?")) return;
              try {
                await revoke(guest, id, path, session);
                access("");
                update(undefined);
                setNotice("Private access removed.");
                fail("");
              } catch {
                fail("Could not remove access. Unlock and retry.");
              }
            }}
          >
            Remove access
          </button>
        </details>
      )}
      {busy && <p role="status">Please wait…</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => refresh((n) => n + 1)}>
            Refresh details
          </button>
        </p>
      )}
      {notice && (
        <p role="status">
          <PackageCheck size={18} />
          {notice}
        </p>
      )}
    </section>
  );
}
