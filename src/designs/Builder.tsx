import { useRef, useState, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { getSellerWebsite, uploadWebsiteImage, sellerProducts, request, type ApiProduct } from "@/services/api";
import { useSellerData } from "@/components/seller/sellerData";
import { Designer } from "./Designer";
import {
  type Config,
  type Field,
  type Area,
  type Mockup,
  type Kind,
  field,
  uid,
  option,
  types,
  presets,
  preset,
  swap,
  choices,
  imageField,
} from "./model";

export const Locked = () => (
  <div>
    Offer custom text, photos and paid extras with Premium. <Link to="/dashboard/billing">View plans</Link>
  </div>
);
type Patch<T> = (changes: Partial<T>) => void;
const change = <T,>(list: T[], i: number, patch: Partial<T>) =>
  list.map((v, j) => (j === i ? { ...v, ...patch } : v));
const omit = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i);
const ask = () =>
  window.confirm("Replace your current questions and print areas? This affects only the form you’re editing.");
function Money({
  label = "Extra per item",
  value,
  set,
}: {
  label?: string;
  value: number;
  set: (n: number) => void;
}) {
  return (
    <label>
      {label} (₹)
      <input
        type="number"
        min="0"
        max="100000"
        step=".01"
        value={value / 100 || ""}
        placeholder="0"
        onChange={(e) => set(Math.round(Number(e.target.value) * 100))}
      />
    </label>
  );
}
export function Example({
  url,
  set,
  title = "Example image",
}: {
  url: string;
  set: (v: string) => void;
  title?: string;
}) {
  const [pending, wait] = useState(false);
  const current = useRef(set);
  current.current = set;
  return (
    <div className="pd-actions">
      {url && <img className="pd-icon" src={url} alt={title} />}
      <label className="pd-file">
        {pending ? "Uploading…" : title}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={pending}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const form = e.currentTarget.closest("form");
            if (form) form.dataset.pictures = String(Number(form.dataset.pictures || 0) + 1);
            wait(true);
            try {
              const img = await uploadWebsiteImage(file, "about");
              current.current(img.url);
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              wait(false);
              if (form) form.dataset.pictures = String(Number(form.dataset.pictures) - 1);
            }
          }}
        />
      </label>
      {url && (
        <button type="button" onClick={() => set("")}>
          Clear image
        </button>
      )}
    </div>
  );
}
function FieldSettings({ f, set, earlier }: { f: Field; set: Patch<Field>; earlier: Field[] }) {
  const parents = earlier.filter((p) => choices(p) || p.type === "checkbox");
  const parent = parents.find((p) => p.id === f.when?.field);
  const photo = imageField(f);
  return (
    <>
      <div className="pd-cols">
        <label>
          Question
          <input value={f.label} maxLength={80} onChange={(e) => set({ label: e.target.value })} />
        </label>
        <Money value={f.fee} set={(fee) => set({ fee })} />
      </div>
      <label className="pd-check">
        <input type="checkbox" checked={f.required} onChange={(e) => set({ required: e.target.checked })} />
        Required when shown
      </label>
      <div className="pd-cols">
        <label>
          Help text
          <input value={f.hint} maxLength={240} onChange={(e) => set({ hint: e.target.value })} />
        </label>
        <label>
          Example answer
          <input value={f.placeholder} maxLength={100} onChange={(e) => set({ placeholder: e.target.value })} />
        </label>
      </div>
      {["text", "message", "number", "gallery"].includes(f.type) && (
        <div className="pd-cols">
          {(["min", "max"] as const).map((k) => (
            <label key={k}>
              {k === "min" ? "Minimum" : "Maximum"}{" "}
              {photo ? "photos" : f.type === "number" ? "value" : "characters"}
              <input
                type="number"
                min={k === "min" ? 0 : 1}
                max={photo ? 20 : f.type === "number" ? 1000000 : 1000}
                value={f[k] ?? ""}
                onChange={(e) => set({ [k]: e.target.value === "" ? undefined : Number(e.target.value) })}
              />
            </label>
          ))}
        </div>
      )}
      {photo && (
        <>
          <div className="pd-cols">
            {(["mb", "minPixels", "included"] as const).map((k) => (
              <label key={k}>
                {{ mb: "Max MB per file", minPixels: "Minimum pixels after crop", included: "Photos included" }[k]}
                <input
                  type="number"
                  min={k === "mb" ? 1 : 0}
                  max={k === "mb" ? 5 : k === "included" ? 20 : 10000}
                  value={f[k]}
                  onChange={(e) => set({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            <Money label="Per extra photo" value={f.extra} set={(extra) => set({ extra })} />
            <label>
              Crop ratio
              <select value={f.ratio} onChange={(e) => set({ ratio: e.target.value })}>
                {["free", "1:1", "4:3", "3:4", "16:9", "3:2", "2:3"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Orientation
              <select value={f.orientation} onChange={(e) => set({ orientation: e.target.value })}>
                {["any", "portrait", "landscape"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="pd-check">
            <input type="checkbox" checked={f.captions} onChange={(e) => set({ captions: e.target.checked })} />
            Allow a caption for each photo
          </label>
        </>
      )}
      {choices(f) && (
        <>
          {f.options.map((o, i) => {
            const edit: Patch<typeof o> = (v) => set({ options: change(f.options, i, v) });
            return (
              <div className="pd-field" key={o.id}>
                <div className="pd-cols">
                  <label>
                    Option {i + 1}
                    <input value={o.label} maxLength={70} onChange={(e) => edit({ label: e.target.value })} />
                  </label>
                  <Money value={o.fee} set={(fee) => edit({ fee })} />
                  {f.type === "font" && (
                    <label>
                      Typeface
                      <select value={o.font} onChange={(e) => edit({ font: e.target.value })}>
                        {["sans-serif", "serif", "monospace", "cursive"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  {f.type === "swatch" && (
                    <label>
                      Swatch
                      <input type="color" value={o.swatch} onChange={(e) => edit({ swatch: e.target.value })} />
                    </label>
                  )}
                </div>
                <div className="pd-actions">
                  <Example title="Thumbnail" url={o.image || ""} set={(image) => edit({ image })} />
                  <button
                    type="button"
                    disabled={f.options.length === 1}
                    onClick={() => set({ options: omit(f.options, i) })}
                  >
                    Remove option
                  </button>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            disabled={f.options.length >= 20}
            onClick={() =>
              set({
                options: [
                  ...f.options,
                  {
                    ...option("New option"),
                    ...(f.type === "font" && { font: "serif" }),
                    ...(f.type === "swatch" && { swatch: "#273543" }),
                  },
                ],
              })
            }
          >
            Add option
          </button>
        </>
      )}
      {(parents.length > 0 || f.when) && (
        <>
          <label>
            Show this question
            <select
              value={f.when?.field || ""}
              onChange={(e) => {
                const p = parents.find((v) => v.id === e.target.value);
                set({
                  when: p ? { field: p.id, values: [p.type === "checkbox" ? "yes" : p.options[0].id] } : undefined,
                });
              }}
            >
              <option value="">Always</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  When {p.label} matches…
                </option>
              ))}
            </select>
          </label>
          {parent && (
            <div className="pd-actions">
              {(parent.type === "checkbox" ? [{ id: "yes", label: "Checked" }] : parent.options).map((o) => {
                const list = f.when!.values,
                  on = list.includes(o.id);
                return (
                  <button
                    type="button"
                    key={o.id}
                    aria-pressed={on}
                    onClick={() =>
                      set({
                        when: { field: parent.id, values: on ? list.filter((v) => v !== o.id) : [...list, o.id] },
                      })
                    }
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}
          {f.when &&
            (!parent ||
              !f.when.values.length ||
              (parent.type !== "checkbox" &&
                f.when.values.some((id) => !parent.options.some((o) => o.id === id)))) && (
              <p role="alert">Select an earlier question and valid options again or choose Always.</p>
            )}
        </>
      )}
    </>
  );
}
function Surface({ item: m, fields, set }: { item: Mockup; fields: Field[]; set: Patch<Mockup> }) {
  const start = useRef<number[]>(),
    [active, select] = useState(0);
  const a = m.zones[active];
  const edit: Patch<Area> = (v) => set({ zones: change(m.zones, active, v) });
  function point(e: PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map((n) =>
      Math.max(0, Math.min(n, 1)),
    );
  }
  return (
    <>
      <div className="pd-cols">
        <label>
          Print position
          <input
            placeholder="Front"
            value={m.name}
            maxLength={60}
            onChange={(e) => set({ name: e.target.value })}
          />
        </label>
        {(["color", "size"] as const).map((k) => (
          <label key={k}>
            Only for {k}
            <input
              placeholder="Any · or exact variant"
              value={m[k]}
              onChange={(e) => set({ [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <Example title="Blank product image" url={m.image} set={(image) => set({ image })} />
      {m.image && (
        <div
          className="pd-surface"
          onPointerDown={(e) => {
            if (!a) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = point(e);
          }}
          onPointerCancel={() => (start.current = undefined)}
          onPointerUp={(e) => {
            if (!start.current) return;
            const [x, y] = start.current,
              [u, v] = point(e);
            start.current = undefined;
            if (Math.abs(u - x) >= 0.03 && Math.abs(v - y) >= 0.03)
              edit({ x: Math.min(x, u), y: Math.min(y, v), w: Math.abs(x - u), h: Math.abs(y - v) });
          }}
        >
          <img alt="Print area layout" src={m.image} draggable={false} />
          {m.zones.map((z, i) => (
            <span
              key={z.id}
              data-active={active === i}
              style={{
                left: z.x * 100 + "%",
                top: z.y * 100 + "%",
                width: z.w * 100 + "%",
                height: z.h * 100 + "%",
              }}
            >
              {i + 1}
            </span>
          ))}
        </div>
      )}
      <small>Add a layer, then drag across the image or use the sliders. Later layers print on top.</small>
      <div className="pd-actions">
        {m.zones.map((z, i) => (
          <button type="button" key={z.id} aria-pressed={i === active} onClick={() => select(i)}>
            Layer {i + 1}
          </button>
        ))}
        <button
          type="button"
          disabled={m.zones.length >= 20 || !fields.length}
          onClick={() => {
            select(m.zones.length);
            set({
              zones: [
                ...m.zones,
                { id: uid(), field: fields[0].id, x: 0.25, y: 0.25, w: 0.5, h: 0.5, index: 0, align: "center" },
              ],
            });
          }}
        >
          Add print area
        </button>
      </div>
      {a && (
        <>
          <div className="pd-cols">
            <label>
              Print answer
              <select value={a.field} onChange={(e) => edit({ field: e.target.value, index: 0 })}>
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Photo number
              <input
                type="number"
                value={a.index + 1}
                min={1}
                max={20}
                onChange={(e) => edit({ index: Number(e.target.value) - 1 })}
              />
            </label>
            {(["fontField", "colorField"] as const).map((k) => (
              <label key={k}>
                {k === "fontField" ? "Font" : "Ink"} from
                <select value={a[k] || ""} onChange={(e) => edit({ [k]: e.target.value || undefined })}>
                  <option value="">Default</option>
                  {fields
                    .filter((f) => f.type === (k === "fontField" ? "font" : "swatch"))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                </select>
              </label>
            ))}
            <label>
              Alignment
              <select value={a.align} onChange={(e) => edit({ align: e.target.value as Area["align"] })}>
                {["left", "center", "right"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {(["x", "y", "w", "h"] as const).map((k, i) => (
              <label key={k}>
                {["Left", "Top", "Width", "Height"][i]} · {Math.round(a[k] * 100)}%
                <input
                  type="range"
                  min={i < 2 ? 0 : 0.03}
                  max={1 - a[(["w", "h", "x", "y"] as const)[i]]}
                  step=".001"
                  value={a[k]}
                  onChange={(e) => edit({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              select(0);
              set({ zones: omit(m.zones, active) });
            }}
          >
            Remove layer
          </button>
        </>
      )}
    </>
  );
}
const endpoint = "/api/seller/personalization/presets";
type Saved = { _id: string; name: string; config: Config };
type BuilderProps = { value?: Config; update: (v: Config) => void; product?: ApiProduct };
export function Builder(props: BuilderProps) {
  const plan = useSellerData("website", getSellerWebsite);
  if (plan.isPending) return <small>Checking personalization access…</small>;
  if (!plan.data)
    return (
      <button type="button" onClick={() => plan.refetch()}>
        Retry loading personalization
      </button>
    );
  const { value, update } = props;
  if (plan.data.plan !== "premium")
    return (
      <div className="pd">
        <Locked />
        {value && value.mode !== "off" && (
          <button type="button" onClick={() => update({ ...value, mode: "off" })}>
            Disable personalization and sell plain
          </button>
        )}
      </div>
    );
  return <PremiumBuilder {...props} />;
}
function PremiumBuilder({ value, update, product }: BuilderProps) {
  const products = useSellerData("products", sellerProducts);
  const saved = useSellerData("print-presets", (signal) => request<Saved[]>(endpoint, { signal }));
  const [start, choose] = useState("Blank"),
    [kind, pick] = useState<Kind>("text"),
    [name, rename] = useState(""),
    [preview, show] = useState(false);
  const [busy, wait] = useState(false);
  const [blank] = useState(() => ({ ...preset("Blank"), mode: "off" as const }));
  const c = value || blank;
  const set: Patch<Config> = (v) => update({ ...c, ...v });
  function replace(source: Config) {
    if (c.fields.length && !ask()) return;
    update({ ...source, version: c.version });
  }
  async function save(method: string, id?: string) {
    if (
      id &&
      !confirm(
        method === "DELETE"
          ? "Delete this preset? Existing products will keep their settings."
          : "Replace this preset with your current questions?",
      )
    )
      return;
    wait(true);
    try {
      await request(endpoint + (id ? "/" + id : ""), {
        method,
        body: method === "DELETE" ? undefined : JSON.stringify({ name, config: { ...c, version: undefined } }),
      });
      await saved.refetch();
      toast.success(method === "DELETE" ? "Preset removed" : "Preset saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const active = c.mode !== "off";
  return (
    <section className="pd pd-builder" data-help="personalization">
      <label className="pd-check">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => set({ mode: e.target.checked ? "required" : "off" })}
        />
        <strong>Personalization</strong>
      </label>
      <small>Collect names, photos and paid extras. Keep stock colors and sizes in Variants.</small>
      {active && (
        <>
          <div className="pd-actions">
            {(["required", "optional"] as const).map((mode) => (
              <button key={mode} type="button" aria-pressed={c.mode === mode} onClick={() => set({ mode })}>
                {mode === "required" ? "Required" : "Optional"}
              </button>
            ))}
            <button type="button" onClick={() => show(!preview)} aria-expanded={preview}>
              Preview as customer
            </button>
          </div>
          {preview && (
            <aside>
              <small>
                Sample view · sample photos stay on this device. Try answering a question to check its price.
              </small>
              <Designer
                key={c.fields.map((f) => f.id).join()}
                config={c}
                color={c.mockups[0]?.color || ""}
                size={c.mockups[0]?.size || ""}
                base={
                  product?.basePrice ||
                  Number(document.querySelector<HTMLInputElement>('[name="basePrice"]')?.value || 0)
                }
                quantity={1}
              />
            </aside>
          )}
          <strong>Start with an example</strong>
          <div className="pd-actions">
            {presets.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  choose(label);
                  replace({ ...preset(label), mode: c.mode });
                }}
              >
                {label === "Blank" ? "Start from scratch" : label}
              </button>
            ))}
          </div>
          <details>
            <summary>Reuse, copy or reset a form</summary>
            <div className="pd-stack">
              <label>
                Copy from product
                <select
                  value=""
                  onChange={(e) => {
                    const source = products.data?.find((p) => p.id === e.target.value)?.personalization;
                    if (source && source.mode !== "paused") replace(source);
                  }}
                >
                  <option value="">Choose a product</option>
                  {products.data
                    ?.filter((p) => p.id !== product?.id && p.personalization && p.personalization.mode !== "off")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </label>
              <button type="button" onClick={() => replace(preset(start))}>
                Reset to preset · {start}
              </button>
              <label>
                Preset name
                <input value={name} maxLength={70} onChange={(e) => rename(e.target.value)} />
              </label>
              <button type="button" disabled={!name.trim() || busy} onClick={() => save("POST")}>
                Save as reusable preset
              </button>
              {saved.isError && (
                <button type="button" onClick={() => saved.refetch()}>
                  Retry saved presets
                </button>
              )}
              {saved.data?.map((p) => (
                <div key={p._id} className="pd-actions">
                  <button
                    type="button"
                    onClick={() => {
                      rename(p.name);
                      replace(p.config);
                    }}
                  >
                    Use {p.name}
                  </button>
                  <button type="button" disabled={!name.trim() || busy} onClick={() => save("PUT", p._id)}>
                    Replace {p.name}
                  </button>
                  <button type="button" disabled={busy} onClick={() => save("DELETE", p._id)}>
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </details>
          <div className="pd-cols">
            <label>
              Section title
              <input value={c.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} />
            </label>
            <Money label="Personalization per unit" value={c.fee} set={(fee) => set({ fee })} />
          </div>
          <details>
            <summary>Instructions, example and preparation</summary>
            <div className="pd-stack">
              {(["instructions", "tips", "lead", "button"] as const).map((key, i) => (
                <label key={key}>
                  {["Instructions", "Upload tips", "Preparation time", "Optional personalization button"][i]}
                  <input
                    maxLength={[500, 300, 100, 45][i]}
                    value={c[key]}
                    onChange={(e) => set({ [key]: e.target.value })}
                  />
                </label>
              ))}
              <Example url={c.example} set={(example) => set({ example })} />
            </div>
          </details>
          <label className="pd-check">
            <input
              type="checkbox"
              checked={c.badge !== false}
              onChange={(e) => set({ badge: e.target.checked })}
            />
            Show personalization badge on product cards
          </label>
          <label className="pd-check">
            <input type="checkbox" checked={c.proof} onChange={(e) => set({ proof: e.target.checked })} />
            Ask buyers to check their design before adding it
          </label>
          <strong>Buyer questions · {c.fields.length}/24</strong>
          <small>
            Up to 20 photos total per design, 40 MB combined. Use the arrows to order questions. Dependent fields
            must follow their choices.
          </small>
          {c.fields.map((f, i) => (
            <details key={f.id} className="pd-question">
              <summary>
                {i + 1}. {f.label} {f.required ? "*" : ""} · {types[f.type]} · Edit
              </summary>
              <div className="pd-stack">
                <div className="pd-actions">
                  {[-1, 1].map((dir) => (
                    <button
                      type="button"
                      key={dir}
                      disabled={!c.fields[i + dir]}
                      onClick={() => set({ fields: swap(c.fields, i, i + dir) })}
                    >
                      {dir === 1 ? "↓ Move down" : "↑ Move up"}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={c.fields.length >= 24}
                    onClick={() =>
                      set({
                        fields: [
                          ...c.fields,
                          {
                            ...f,
                            id: uid(),
                            label: f.label + " copy",
                            options: f.options.map((o) => ({ ...o, id: uid() })),
                          },
                        ],
                      })
                    }
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        !confirm(
                          "Remove this field and its print areas? Dependent questions will become unconditional.",
                        )
                      )
                        return;
                      set({
                        fields: omit(c.fields, i).map((v) =>
                          v.when?.field === f.id ? { ...v, when: undefined } : v,
                        ),
                        mockups: c.mockups.map((m) => ({
                          ...m,
                          zones: m.zones
                            .filter((a) => a.field !== f.id)
                            .map((a) => ({
                              ...a,
                              fontField: a.fontField === f.id ? undefined : a.fontField,
                              colorField: a.colorField === f.id ? undefined : a.colorField,
                            })),
                        })),
                      });
                    }}
                  >
                    Remove
                  </button>
                </div>
                <FieldSettings
                  f={f}
                  earlier={c.fields.slice(0, i)}
                  set={(v) => set({ fields: change(c.fields, i, v) })}
                />
              </div>
            </details>
          ))}
          <div className="pd-actions">
            <select aria-label="Field type" value={kind} onChange={(e) => pick(e.target.value as Kind)}>
              {Object.entries(types).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={c.fields.length >= 24}
              onClick={() => set({ fields: [...c.fields, field(kind)] })}
            >
              + Add field
            </button>
          </div>
          <strong>Print preview · optional</strong>
          <small>
            Without a mockup, customers see their actual answers and photos. Add a blank image and draw the
            printable area to show placement.
          </small>
          {c.mockups.map((m, i) => (
            <details key={m.id}>
              <summary>{m.name} · Edit mockup</summary>
              <div className="pd-stack">
                <Surface item={m} fields={c.fields} set={(v) => set({ mockups: change(c.mockups, i, v) })} />
                <button type="button" onClick={() => set({ mockups: omit(c.mockups, i) })}>
                  Remove mockup
                </button>
              </div>
            </details>
          ))}
          <button
            type="button"
            disabled={c.mockups.length >= 8}
            onClick={() =>
              set({
                mockups: [
                  ...c.mockups,
                  {
                    id: uid(),
                    name: c.mockups.length ? "Back" : "Front",
                    image: "",
                    color: "",
                    size: "",
                    zones: [],
                  },
                ],
              })
            }
          >
            + Add mockup
          </button>
          <small>Save product makes these questions and prices live immediately.</small>
        </>
      )}
    </section>
  );
}
