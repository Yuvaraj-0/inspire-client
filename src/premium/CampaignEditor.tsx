import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Megaphone,
  Monitor,
  Pause,
  Pencil,
  Play,
  Plus,
  Smartphone,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { readable } from "@/components/storefront/templates/presentation";
import { Banner } from "./Campaign";
import { CampaignArt } from "./CampaignArt";
import { blankCampaign, campaignStatus, presets, types, type Campaign } from "./campaignData";
import { useData, useAction } from "./api";
import { photo } from "./photo";
import "./campaignEditor.css";

type Preset = (typeof presets)[number];
function withDesign(c: Campaign, preset: Preset): Campaign {
  return { ...c, ...preset, color: "#ffffff", visible: false };
}
export function DesignShelf({ choose }: { choose?: (p: Preset) => void }) {
  const [start, move] = useState(0);
  const batch = presets.slice(start, start + 3);
  function turn(n: number) {
    move((start + n + presets.length) % presets.length);
  }
  return (
    <section className="cm-shelf" aria-label="Campaign designs">
      <header className="cm-heading">
        <h3>{choose ? "Start with a design" : "Campaign designs"}</h3>
        <div className="cm-arrows">
          <span aria-live="polite">
            {start + 1}–{start + batch.length} of {presets.length}
          </span>
          <button type="button" aria-label="Previous designs" onClick={() => turn(-3)}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Next designs" onClick={() => turn(3)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </header>
      <div className="cm-designs">
        {batch.map((p) => {
          const contents = (
            <>
              <CampaignArt type={p.type} />
              <span className="cm-kind">{p.type}</span>
              <strong>{p.heading}</strong>
              {choose && (
                <span className="cm-use">
                  Use design <ArrowUpRight size={15} />
                </span>
              )}
            </>
          );
          return choose ? (
            <button
              type="button"
              key={p.name}
              className="cm-sample"
              style={{ backgroundColor: p.background }}
              aria-label={"Use " + p.name + " design"}
              onClick={() => choose(p)}
            >
              {contents}
            </button>
          ) : (
            <div key={p.name} className="cm-sample" style={{ backgroundColor: p.background }}>
              {contents}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Preview({ draft }: { draft: Campaign }) {
  const [mobile, toggle] = useState(false);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (draft.type !== "Countdown") return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [draft.type]);
  const image = mobile ? draft.mobile || draft.image : draft.image || draft.mobile;
  return (
    <section className="cm-preview" aria-label="Live preview">
      <div className="cm-heading">
        <h3>Live preview</h3>
        <div className="cm-arrows">
          <button
            type="button"
            aria-label="Desktop preview"
            aria-pressed={!mobile}
            onClick={() => toggle(false)}
          >
            <Monitor size={17} />
          </button>
          <button
            type="button"
            aria-label="Mobile preview"
            aria-pressed={mobile}
            onClick={() => toggle(true)}
          >
            <Smartphone size={17} />
          </button>
        </div>
      </div>
      <div className="cm-stage" data-mobile={mobile}>
        <div>
          <Banner
            c={{ ...draft, image, mobile: "", heading: draft.heading || "Your headline here" }}
            now={now}
          />
        </div>
      </div>
      {readable(draft.background, draft.color) !== draft.color && (
        <p role="status">The text may be hard to read. Choose a lighter or darker text color.</p>
      )}
    </section>
  );
}

const date = (value: string, timeZone: string) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const statuses = ["All", "Published", "Scheduled", "Paused", "Expired"];

export default function CampaignEditor() {
  const { user } = useAuth();
  const query = useData<Campaign[]>("/campaigns");
  const [draft, set] = useState<Campaign | undefined>(() => {
    const content = sessionStorage.getItem("campaign-copy:" + user?.id);
    if (content) {
      sessionStorage.removeItem("campaign-copy:" + user?.id);
      return { ...blankCampaign(), heading: content.slice(0, 200), description: content.slice(200, 700) };
    }
  });
  const { send, busy } = useAction();
  const [uploading, wait] = useState(false);
  const [filter, selectFilter] = useState("All");
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (draft || !query.data?.length) return;
    const id = setInterval(
      () => tick(Date.now()),
      query.data.some((c) => c.type === "Countdown") ? 1000 : 15000,
    );
    return () => clearInterval(id);
  }, [draft, query.data]);

  function edit(c?: Campaign) {
    set(c);
    tick(Date.now());
    window.scrollTo(0, 0);
  }
  async function save(c: Campaign) {
    const values = Object.fromEntries(
      Object.keys(blankCampaign()).map((key) => [key, c[key as keyof Campaign]]),
    );
    if (await send("/campaigns" + (c._id ? "/" + c._id : ""), values, c._id ? "PUT" : "POST")) {
      tick(Date.now());
      if (draft) {
        selectFilter("All");
        edit();
      }
    }
  }

  const d = draft;
  if (d) {
    const offset = d.zone === "UTC" ? 0 : 19800000;
    const invalidTime = Date.parse(d.end) <= Date.parse(d.start);
    const saving = busy || uploading;
    return (
      <form
        className="cm-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!saving && !invalidTime) void save(d);
        }}
      >
        <header className="cm-heading">
          <h3>{d._id ? "Edit campaign" : "New campaign"}</h3>
          <button type="button" disabled={saving} onClick={() => edit()}>
            Cancel
          </button>
        </header>
        <Preview draft={d} />
        <fieldset disabled={saving} className="px-box cm-fields">
          <h3>Content</h3>
          <div className="cm-pair">
            <label>
              Start with a preset
              <select value="" onChange={(e) => set(withDesign(d, presets[Number(e.target.value)]))}>
                <option disabled value="">
                  Choose a preset
                </option>
                {presets.map((p, i) => (
                  <option key={p.name} value={i}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Format
              <select value={d.type} onChange={(e) => set({ ...d, type: e.target.value })}>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Campaign name
            <input
              required
              maxLength={120}
              placeholder="For your dashboard"
              value={d.name}
              onChange={(e) => set({ ...d, name: e.target.value })}
            />
          </label>
          <label>
            {d.type === "Rotating" ? "Heading (separate messages with |)" : "Heading"}
            <input
              required
              maxLength={200}
              placeholder="What should shoppers see?"
              value={d.heading}
              onChange={(e) => set({ ...d, heading: e.target.value })}
            />
          </label>
          <label>
            Description
            <textarea
              maxLength={500}
              rows={2}
              value={d.description}
              onChange={(e) => set({ ...d, description: e.target.value })}
            />
          </label>
          <div className="cm-pair">
            <label>
              Button text
              <input
                maxLength={45}
                value={d.button}
                onChange={(e) => set({ ...d, button: e.target.value })}
              />
            </label>
            <label>
              Store path
              <input
                required
                list="cm-paths"
                value={d.destination}
                onChange={(e) => set({ ...d, destination: e.target.value })}
              />
            </label>
          </div>
          <datalist id="cm-paths">
            {["/", "/products", "/about", "/contact", "/cart", "/checkout"].map((path) => (
              <option key={path}>{path}</option>
            ))}
          </datalist>
          <label>
            Coupon code
            <input
              maxLength={40}
              placeholder="Optional existing coupon"
              value={d.code}
              onChange={(e) => set({ ...d, code: e.target.value })}
            />
          </label>
        </fieldset>
        <fieldset disabled={saving} className="px-box cm-fields">
          <h3>Design</h3>
          <div className="cm-pair">
            {(["background", "color"] as const).map((k) => (
              <label key={k}>
                {k === "color" ? "Text color" : "Background"}
                <span className="cm-swatch">
                  <input type="color" value={d[k]} onChange={(e) => set({ ...d, [k]: e.target.value })} />
                  <span aria-hidden>{d[k]}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="cm-pair">
            {(["image", "mobile"] as const).map((k) => {
              const title = k === "mobile" ? "Mobile image" : "Desktop image";
              return (
                <div key={k}>
                  <label className="cm-upload">
                    {d[k] ? <img alt="" src={d[k]} /> : <Upload size={19} />}
                    {title}
                    <input
                      type="file"
                      aria-label={title}
                      accept="image/png,image/jpeg,image/webp"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        wait(true);
                        try {
                          const url = await photo(f, 1024);
                          set((prev) => prev && { ...prev, [k]: url });
                        } catch (e) {
                          toast.error((e as Error).message);
                        } finally {
                          wait(false);
                        }
                      }}
                    />
                  </label>
                  {d[k] && (
                    <button className="cm-remove" type="button" onClick={() => set({ ...d, [k]: "" })}>
                      <X size={14} />
                      Remove image
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p>Use a PNG, JPEG or WebP up to 5 MB. Your image replaces the illustration.</p>
        </fieldset>
        <fieldset disabled={saving} className="px-box cm-fields">
          <h3>Schedule</h3>
          <div className="cm-pair">
            <label>
              Time zone
              <select value={d.zone} onChange={(e) => set({ ...d, zone: e.target.value })}>
                <option>Asia/Kolkata</option>
                <option>UTC</option>
              </select>
            </label>
            <label>
              Priority
              <input
                type="number"
                min="0"
                max="999"
                value={d.priority}
                onChange={(e) => set({ ...d, priority: Number(e.target.value) })}
              />
            </label>
            {(["start", "end"] as const).map((k) => (
              <label key={k}>
                {k === "start" ? "Starts" : "Ends"}
                <input
                  type="datetime-local"
                  required
                  value={new Date(Date.parse(d[k]) + offset).toISOString().slice(0, 16)}
                  onChange={(e) => {
                    if (e.target.value)
                      set({ ...d, [k]: new Date(e.target.valueAsNumber - offset).toISOString() });
                  }}
                />
              </label>
            ))}
          </div>
          {invalidTime && <p role="alert">Select an end time after the start.</p>}
          <label>
            <input
              type="checkbox"
              checked={d.dismissible}
              onChange={() => set({ ...d, dismissible: !d.dismissible })}
            />{" "}
            Allow dismissal
          </label>
          <label>
            <input
              type="checkbox"
              checked={d.visible}
              onChange={() => set({ ...d, visible: !d.visible })}
            />{" "}
            Publish on schedule
          </label>
        </fieldset>
        <div className="cm-actions">
          <button disabled={saving || invalidTime} className="primary">
            {busy ? "Saving…" : uploading ? "Preparing image…" : "Save campaign"}
          </button>
          <span>{d.visible ? "Publishes on schedule" : "Saves as paused"}</span>
        </div>
      </form>
    );
  }

  const rows = query.data || [];
  const shown = rows.filter((c) => filter === "All" || campaignStatus(c, now) === filter);
  return (
    <div className="cm-work">
      <DesignShelf choose={(p) => edit(withDesign(blankCampaign(), p))} />
      <section className="cm-list">
        <header className="cm-heading">
          <h3>
            Your campaigns <span>{rows.length}</span>
          </h3>
          <button className="primary" onClick={() => edit(blankCampaign())}>
            <Plus size={17} />
            New campaign
          </button>
        </header>
        {!!rows.length && (
          <div className="cm-filters" role="group" aria-label="Filter campaigns">
            {statuses.map((label) => (
              <button key={label} aria-pressed={label === filter} onClick={() => selectFilter(label)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {query.isError ? (
          <div role="alert">
            {query.error.message} <button onClick={() => void query.refetch()}>Retry</button>
          </div>
        ) : query.isLoading ? (
          <p role="status">Loading campaigns…</p>
        ) : (
          !shown.length && (
            <div className="cm-empty">
              <Megaphone size={26} />
              <strong>
                {rows.length ? "No " + filter.toLowerCase() + " campaigns" : "Create your first campaign"}
              </strong>
              {rows.length ? (
                <button onClick={() => selectFilter("All")}>Show all campaigns</button>
              ) : (
                <p>Pick a design above or start with a blank campaign.</p>
              )}
            </div>
          )
        )}
        {shown.map((c) => {
          const status = campaignStatus(c, now);
          return (
            <article key={c._id} className="px-box cm-card">
              <div className="cm-heading">
                <h3>{c.name}</h3>
                <span className="cm-status" data-state={status}>
                  {status}
                </span>
              </div>
              <Banner c={c} now={now} />
              <div className="cm-heading">
                <small>
                  <CalendarDays size={15} />
                  {date(c.start, c.zone)} – {date(c.end, c.zone)} · {c.zone === "UTC" ? "UTC" : "IST"}
                </small>
                <div className="cm-actions">
                  <button disabled={busy} onClick={() => edit(c)}>
                    <Pencil size={15} />
                    Edit
                  </button>
                  <button
                    disabled={busy || status === "Expired"}
                    onClick={() => void save({ ...c, visible: !c.visible })}
                  >
                    {c.visible ? (
                      <>
                        <Pause size={15} />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play size={15} />
                        Publish
                      </>
                    )}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      const reset = status === "Expired" ? blankCampaign() : c;
                      edit({
                        ...c,
                        _id: undefined,
                        name: c.name.slice(0, 115) + " copy",
                        visible: false,
                        start: reset.start,
                        end: reset.end,
                      });
                    }}
                  >
                    <Copy size={15} />
                    Duplicate
                  </button>
                  <button
                    className="cm-danger"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Delete this campaign?"))
                        void send("/campaigns/" + c._id, {}, "DELETE", "Deleted");
                    }}
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
