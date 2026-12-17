import { useAuth } from "@/context/AuthContext";
import { useState } from "react";
import { Banner } from "./Campaign";
import { blankCampaign, presets, types, type Campaign } from "./campaignData";
import { useData, useAction } from "./api";
import { photo } from "./photo";
import { toast } from "sonner";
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
  function edit(c: Campaign) {
    set(c);
    window.scrollTo(0, 0);
  }
  async function save(c: Campaign) {
    const values = Object.fromEntries(Object.keys(blankCampaign()).map((key) => [key, c[key as keyof Campaign]]));
    if (await send("/campaigns" + (c._id ? "/" + c._id : ""), values, c._id ? "PUT" : "POST")) set(undefined);
  }
  const d = draft;
  if (d) {
    const offset = d.zone === "UTC" ? 0 : 19800000;
    return (
      <form
        className="px-box"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !uploading) save(d);
        }}
      >
        <h3>{d._id ? "Edit campaign" : "New campaign"}</h3>
        <div className="px-grid">
          <label>
            Start with a preset
            <select
              defaultValue=""
              onChange={(e) =>
                set({
                  ...d,
                  name: e.target.value,
                  heading: e.target.value + " · Explore the collection",
                  visible: false,
                })
              }
            >
              <option disabled value="">
                Choose a preset
              </option>
              {presets.map((p) => (
                <option key={p}>{p}</option>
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
          {(
            [
              "name",
              "heading",
              "description",
              "button",
              "destination",
              "code",
              "background",
              "color",
              "priority",
            ] as const
          ).map((k) => (
            <label key={k}>
              {
                {
                  name: "Campaign name",
                  heading: d.type === "Rotating" ? "Heading (separate messages with |)" : "Heading",
                  description: "Description",
                  button: "Button text",
                  destination: "Store path",
                  code: "Coupon code",
                  background: "Background",
                  color: "Text color",
                  priority: "Priority",
                }[k]
              }
              <input
                required={["name", "heading", "destination"].includes(k)}
                type={k === "priority" ? "number" : ["background", "color"].includes(k) ? "color" : "text"}
                value={d[k]}
                onChange={(e) => set({ ...d, [k]: k === "priority" ? +e.target.value : e.target.value })}
              />
            </label>
          ))}
          {(["image", "mobile"] as const).map((k) => (
            <label key={k}>
              {k === "mobile" ? "Mobile" : "Desktop"} image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploading}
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
              {d[k] && (
                <button type="button" onClick={() => set({ ...d, [k]: "" })}>
                  Remove image
                </button>
              )}
            </label>
          ))}
          <label>
            Time zone
            <select value={d.zone} onChange={(e) => set({ ...d, zone: e.target.value })}>
              <option>Asia/Kolkata</option>
              <option>UTC</option>
            </select>
          </label>
          {(["start", "end"] as const).map((k) => (
            <label key={k}>
              {k === "start" ? "Starts" : "Ends"}
              <input
                type="datetime-local"
                required
                value={new Date(Date.parse(d[k]) + offset).toISOString().slice(0, 16)}
                onChange={(e) => {
                  if (e.target.value) set({ ...d, [k]: new Date(e.target.valueAsNumber - offset).toISOString() });
                }}
              />
            </label>
          ))}
        </div>
        <div className="px-row">
          <label>
            <input
              type="checkbox"
              checked={d.dismissible}
              onChange={() => set({ ...d, dismissible: !d.dismissible })}
            />{" "}
            Allow dismissal
          </label>
          <label>
            <input type="checkbox" checked={d.visible} onChange={() => set({ ...d, visible: !d.visible })} />{" "}
            Publish on schedule
          </label>
        </div>
        <h3>Preview</h3>
        <Banner c={d} now={Date.now()} />
        <div className="px-row">
          <button disabled={busy || uploading} className="primary">
            Save campaign
          </button>
          <button disabled={uploading} type="button" onClick={() => set(undefined)}>
            Cancel
          </button>
        </div>
      </form>
    );
  }
  return (
    <>
      <div>
        <button className="primary" onClick={() => edit(blankCampaign())}>
          New campaign
        </button>
      </div>
      {!query.data?.length && (
        <p>
          {query.error?.message ||
            (query.isLoading ? "Loading…" : "Create a promotion and choose when to show it.")}
        </p>
      )}
      {query.data?.map((c) => (
        <div key={c._id} className="px-box">
          <h3>
            {c.name} ·{" "}
            {Date.parse(c.end) <= Date.now()
              ? "Expired"
              : !c.visible
                ? "Paused"
                : Date.parse(c.start) > Date.now()
                  ? "Scheduled"
                  : "Published"}
          </h3>
          <Banner c={c} now={Date.now()} />
          <div className="px-row">
            <button onClick={() => edit(c)}>Edit</button>
            <button
              disabled={busy || Date.parse(c.end) <= Date.now()}
              onClick={() => save({ ...c, visible: !c.visible })}
            >
              {c.visible ? "Pause" : "Publish"}
            </button>
            <button onClick={() => edit({ ...c, _id: undefined, name: c.name + " copy", visible: false })}>
              Duplicate
            </button>
            <button
              onClick={() =>
                confirm("Delete this campaign?") && send("/campaigns/" + c._id, {}, "DELETE", "Deleted")
              }
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
