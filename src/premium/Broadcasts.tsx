import { useEffect, useState, type FormEvent } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Mail, MessageCircle, Plus, RefreshCw, Users } from "lucide-react";
import type { StoreSettings } from "@/services/api";
import { useAction, useData } from "./api";

type Channel = "email" | "whatsapp";
type Audience = { mode: "live" | "off" | "preview"; count: number };
type Draft = { name: string; subject: string; message: string; _id?: string };
type Campaign = Draft & {
  _id: string; channel: Channel; updatedAt: string; scheduled?: string; total?: number;
  mode?: Audience["mode"]; state: string; accepted: number; skipped: number; failed: number; simulated: number;
};
type Data = Record<Channel, Audience> & { rows: Campaign[] };
const when = (s: string) => new Date(s).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export function Broadcasts({ channel }: { channel: Channel }) {
  const { store } = useOutletContext<{ store: StoreSettings }>();
  const { data, error, refetch } = useData<Data>("/broadcasts");
  const { send, busy } = useAction();
  const [draft, edit] = useState<Draft>();
  const [review, setReview] = useState<Campaign & { audience: Audience }>();
  const [schedule, setSchedule] = useState("");
  const [notice, setNotice] = useState("");
  const email = channel === "email";
  const name = email ? "Email" : "WhatsApp";
  const Icon = email ? Mail : MessageCircle;
  const rows = data?.rows.filter(c => c.channel === channel) ?? [];
  const pending = rows.some(c => ["queued", "sending"].includes(c.state));
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => { void refetch(); }, 15000);
    return () => clearInterval(timer);
  }, [refetch, pending]);
  if (!data) return error ? <div role="alert">{error.message} <button onClick={() => void refetch()}>Retry</button></div>
    : <p>Loading campaigns…</p>;
  const { count, mode } = data[channel];
  const preview = mode === "preview";
  const stale = review && (review.audience.mode !== mode || review.audience.count !== count ||
    !rows.some(c => c._id === review._id && c.state === "draft" && c.updatedAt === review.updatedAt));
  const current = draft || review;
  const max = email ? 3000 : 500;
  const root = "/s/" + store.slug;
  const unavailable = mode === "off" || count === 0 || count > 5000;
  function close() {
    edit(undefined);
    setReview(undefined);
    setSchedule("");
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const { _id, name, subject, message } = draft;
    const result = await send("/broadcasts" + (_id ? "/" + _id : ""),
      { channel, name, subject, message }, _id ? "PUT" : "POST", "Draft saved");
    if (result) close();
  }
  async function queue() {
    if (!review || busy || unavailable || stale) return;
    const result = await send("/broadcasts/" + review._id + "/queue", {
      mode, count, revision: review.updatedAt, ...(schedule && { scheduled: new Date(schedule).toISOString() }),
    }, "POST", "");
    if (result) {
      setNotice(schedule ? "Scheduled for " + when(schedule) : preview ? "Simulation started. No messages will leave the app." : "Campaign queued for delivery.");
      close();
    } else await refetch();
  }
  return (
    <>
      <section className="px-box px-audience">
        <div className="px-row">
          <span className="px-badge"><Users size={16} />{count} subscriber{count === 1 ? "" : "s"}</span>
          <strong>{preview ? "Preview only" : mode === "live" ? "Live delivery" : "Delivery unavailable"}</strong>
        </div>
        <p>{preview ? "Try the entire flow locally. No messages will be sent." : mode === "off"
          ? "You can save drafts. Ask the platform owner to configure " + (email ? "Resend." : "the Twilio sender and approved marketing template.")
          : "Only subscribed customers of " + store.name + " will receive this offer."}</p>
        <p>Customers can opt in under <Link to={root + "/account/settings"} target="_blank" rel="noreferrer">Account settings</Link> on your store.</p>
        {count > 5000 && <p role="alert">This audience exceeds the 5,000 recipient limit.</p>}
        <div className="px-row">
          {!current && <button className="primary" onClick={() => {
            setNotice(""); edit({ name: "", subject: "", message: "" });
          }}><Plus size={16} />New {name} campaign</button>}
          <button disabled={busy} onClick={() => void refetch()}><RefreshCw size={15} />Refresh</button>
        </div>
      </section>
      {notice && <p role="status">{notice}</p>}
      {draft && (
        <form className="px-box" onSubmit={save}>
          <h3>{draft._id ? "Edit draft" : "Create a draft"}</h3>
          <label>Campaign name<input required maxLength={90} value={draft.name}
            onChange={e => edit({ ...draft, name: e.target.value })} placeholder="Weekend collection" /></label>
          {email && <label>Email subject<input required maxLength={120} value={draft.subject}
            onChange={e => edit({ ...draft, subject: e.target.value })} /></label>}
          <label>Offer message<textarea required rows={5} maxLength={max} value={draft.message}
            onChange={e => edit({ ...draft, message: email ? e.target.value : e.target.value.replace(/\s+/g, " ") })} /></label>
          <small>{draft.message.length} / {max} characters · {email ? "Plain text" : "One line in the approved template"}</small>
          <div className="px-row">
            <button className="primary" disabled={busy}>Save draft</button>
            <button type="button" disabled={busy} onClick={close}>Cancel</button>
          </div>
        </form>
      )}
      {current && (
        <section className="px-box">
          <h3 className="px-row"><Icon size={20} />{email ? "Email preview" : "WhatsApp template preview"}</h3>
          <div className="px-message-preview">
            <strong>{store.name}{email && " · " + (current.subject || "Your subject")}</strong>
            <div>{current.message || "Your offer will appear here."}</div>
            <span>{(store.customDomain ? "https://" + store.customDomain : store.publicUrl || location.origin + root) + "/products"}</span>
            <small>{email ? "Unsubscribe from promotional email" : "Reply STOP to stop all offers from this sender."}</small>
          </div>
          {review && <>
            <label>Schedule in local time (optional)<input type="datetime-local" value={schedule}
              onChange={e => setSchedule(e.target.value)} /></label>
            {stale ? <p role="alert">The audience, delivery settings or draft changed. Return to campaigns and review again.</p> :
              <p>{preview ? "Simulate for " : "Send to "}<b>{count} {email ? "email" : "WhatsApp"} subscriber{count === 1 ? "" : "s"}</b>
                {schedule ? " on " + when(schedule) : preview ? " now" : " on the next job run"}. {preview ? "No external delivery." : "Provider charges may apply."}</p>}
            <div className="px-row">
              <button className="primary" disabled={busy || unavailable || stale} onClick={queue}>
                {busy ? "Saving…" : preview ? "Confirm simulation" : schedule ? "Confirm schedule" : "Confirm send"}
              </button>
              <button disabled={busy} onClick={close}>Back to campaigns</button>
            </div>
          </>}
        </section>
      )}
      {!current && <>
        <h3>Campaign history</h3>
        {!rows.length && <p>Save a draft to preview and schedule your first offer.</p>}
        {rows.map(c => (
          <section className="px-box" key={c._id}>
            <div className="px-row"><strong>{c.name}</strong>
              <span className="px-badge">{c.state === "queued" && Date.parse(c.scheduled!) > Date.now() ? "scheduled" : c.state}</span>
              {c.mode === "preview" && <small>Simulation</small>}</div>
            <p>{c.subject || c.message}</p>
            {c.scheduled && <small>{when(c.scheduled)} · {c.total} recipient{c.total === 1 ? "" : "s"}</small>}
            {!!c.total && <div className="px-row">
              <b>{c.mode === "preview" ? c.simulated + " simulated" : c.accepted + " accepted by provider"}</b>
              <span>{c.skipped} skipped</span><span>{c.failed} failed</span>
            </div>}
            {c.state === "stopped" && <p>Store access or delivery configuration changed. Remaining messages were stopped.</p>}
            {c.state === "review" && <p>Sending was interrupted. Check the provider before retrying.</p>}
            <div className="px-row">
              {c.state === "draft" && <>
                <button onClick={() => edit(c)}>Edit</button>
                <button className="primary" disabled={unavailable || busy}
                  onClick={() => {setNotice(""); setReview({ ...c, audience: data[channel] });}}>Review campaign</button>
              </>}
              {["draft","queued","sending"].includes(c.state) && <button disabled={busy} onClick={() => {
                if (confirm("Cancel this campaign? Messages already submitted cannot be recalled."))
                  void send("/broadcasts/" + c._id + "/cancel", {}, "POST", "Campaign cancelled");
              }}>Cancel campaign</button>}
            </div>
          </section>
        ))}
      </>}
    </>
  );
}
