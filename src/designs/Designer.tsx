import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ImagePlus, ArrowUp, ArrowDown, RotateCw, Trash2, ShieldCheck, CheckCircle2 } from "lucide-react";
import { request } from "@/services/api";
import { usePhotos } from "./usePhotos";
import { Bill, Proof, Crop } from "./Proof";
import {
  type Config,
  type Design,
  type Field,
  type Answers,
  type Picture,
  type Photo,
  fees,
  visible,
  clean,
  photoWarning,
  imageField,
  photos,
  values,
  price,
  swap,
} from "./model";

export type EditorHandle = { save: () => Promise<Design | undefined> };
type Props = {
  config: Config;
  path?: string;
  initial?: Design;
  color: string;
  size: string;
  base: number;
  quantity: number;
  onBusy?: (busy: boolean) => void;
};
const defaults = { x: 0.5, y: 0.5, zoom: 1, rotation: 0, fit: "cover" as const };
const errorText = (err: unknown) => (err instanceof Error ? err.message : "Could not save. Please retry.");
const post = <T,>(path: string, data: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(data) });

export const Designer = forwardRef<EditorHandle, Props>(function Designer(
  { config: c, path, initial, color, size, base, quantity, onBusy },
  ref,
) {
  const [answers, set] = useState<Answers>(initial?.answers || {});
  const [confirmed, confirm] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [progress, percent] = useState(0);
  const [retry, retryWith] = useState<{ field: Field; files: File[] } | null>(null);
  const [session, update] = useState(initial);
  const live = useRef(initial),
    task = useRef(false),
    box = useRef<HTMLDivElement>(null),
    controller = useRef<AbortController>();
  const access = path && session ? path + "/" + session.id : "";
  const { images: privateImages, error: photoError } = usePhotos(access, c, answers);
  const [local, sample] = useState<Record<string, Photo>>({});
  const urls = useRef(new Set<string>());
  const images = path ? privateImages : local;
  useEffect(() => {
    const previews = urls.current;
    return () => previews.forEach((src) => URL.revokeObjectURL(src));
  }, []);
  const active = visible(c.fields, answers);
  const normalized = clean(c.fields, answers);
  useEffect(() => {
    confirm(false);
  }, [color, size, base, c.version]);
  useEffect(() => () => controller.current?.abort(), []);
  function assign(d: Design) {
    live.current = d;
    update(d);
    return d;
  }
  async function ensure() {
    if (live.current) return live.current;
    return assign(await post<Design>(path!, { version: c.version }));
  }
  function working(value: boolean) {
    task.current = value;
    wait(value);
    onBusy?.(value);
  }
  function change(f: Field, value: Answers[string]) {
    set((old) => ({ ...old, [f.id]: value }));
    confirm(false);
    fail("");
  }
  function invalid(message: string, id?: string) {
    fail(message);
    const el = id
      ? box.current?.querySelector<HTMLElement>('[data-answer="' + id + '"]')
      : box.current?.querySelector<HTMLElement>("[role=alert]");
    requestAnimationFrame(() => {
      const target = el || box.current?.querySelector<HTMLElement>("[role=alert]");
      target?.scrollIntoView({ block: "center" });
      target?.querySelector<HTMLElement>("input,textarea,select,button")?.focus({ preventScroll: true });
    });
    return undefined;
  }
  useImperativeHandle(ref, () => ({
    async save() {
      if (!path || task.current) return;
      if (retry && active.some((f) => f.id === retry.field.id))
        return invalid("Retry the failed upload or dismiss it before continuing.", retry.field.id);
      for (const f of active) {
        const v = normalized[f.id];
        if (!v && f.required) return invalid("Complete " + f.label + " first.", f.id);
        if (!v) continue;
        if (imageField(f)) {
          if (v.length < (f.min || 1))
            return invalid("Add at least " + f.min + " photos for " + f.label + ".", f.id);
          for (const pic of photos(answers, f)) {
            if (!images[pic.asset]) return invalid("Wait for the photo to load or retry.", f.id);
            const warn = photoWarning(f, pic, images[pic.asset]);
            if (warn) return invalid(warn, f.id);
          }
        } else if (typeof v === "string" && ["text", "message", "number"].includes(f.type)) {
          const n = f.type === "number" ? Number(v) : v.length;
          if (
            n < (f.min ?? 0) ||
            n > (f.max ?? (f.type === "number" ? 1000000 : 1000)) ||
            (f.type === "number" && !/^\d+$/.test(v))
          )
            return invalid("Check the limits for " + f.label + ".", f.id);
        }
      }
      if (c.proof && !confirmed) return invalid("Please check your spelling, images and layout.", "proof");
      working(true);
      fail("");
      try {
        const draft = await ensure();
        const saved = await post<Design>(path + "/" + draft.id + "/save", {
          revision: draft.revision,
          color,
          size,
          answers: normalized,
          confirmed,
          variantPrice: base,
        });
        assign(saved);
        return saved;
      } catch (err) {
        invalid(errorText(err));
      } finally {
        working(false);
      }
    },
  }));
  async function upload(f: Field, files: File[]) {
    if (task.current || !files.length) return;
    const list = [...photos(answers, f)];
    if (list.length + files.length > (f.max ?? (f.type === "gallery" ? 20 : 1)))
      return invalid("Choose up to " + (f.max ?? 1) + " photos.", f.id);
    working(true);
    fail("");
    retryWith(null);
    confirm(false);
    let index = 0;
    try {
      const draft = path ? await ensure() : null;
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > f.mb * 1048576)
          throw Error("Choose a JPEG, PNG or WebP up to " + f.mb + " MB.");
        if (!draft) {
          const src = URL.createObjectURL(file);
          urls.current.add(src);
          const img = new Image();
          img.src = src;
          await img.decode();
          const asset = crypto.randomUUID();
          sample((old) => ({
            ...old,
            [asset]: { image: src, width: img.naturalWidth, height: img.naturalHeight, bytes: file.size },
          }));
          list.push({ ...defaults, asset, caption: "" });
          change(f, [...list]);
          index++;
          continue;
        }
        const body = new FormData();
        body.set("image", file);
        body.set("revision", String(live.current!.revision));
        percent(0);
        controller.current = new AbortController();
        const data = await request<{ asset: string; revision: number }>(
          path + "/" + draft.id + "/assets",
          { method: "POST", body, signal: controller.current.signal },
          percent,
        );
        assign({ ...draft, revision: data.revision });
        list.push({ ...defaults, asset: data.asset, caption: "" });
        change(f, [...list]);
        index++;
      }
    } catch (err) {
      fail(errorText(err));
      retryWith({ field: f, files: files.slice(index) });
    } finally {
      working(false);
      controller.current = undefined;
    }
  }
  async function remove(f: Field, pic: Picture) {
    if (!path) {
      const src = local[pic.asset]?.image;
      if (src) {
        URL.revokeObjectURL(src);
        urls.current.delete(src);
      }
      change(
        f,
        photos(answers, f).filter((row) => row !== pic),
      );
      return;
    }
    if (!access || task.current) return;
    working(true);
    try {
      const result = await post<{ revision: number }>(access + "/assets/" + pic.asset + "/remove", {
        revision: live.current!.revision,
      });
      assign({ ...live.current!, revision: result.revision });
      change(
        f,
        photos(answers, f).filter((row) => row !== pic),
      );
    } catch (err) {
      fail(errorText(err));
    } finally {
      working(false);
    }
  }
  function gallery(f: Field) {
    const list = photos(answers, f);
    const max = f.max ?? (f.type === "gallery" ? 20 : 1);
    return (
      <>
        <small>
          {f.min ? f.min + "–" : "Up to "}
          {max} photo{max > 1 ? "s" : ""} · JPEG, PNG or WebP · {f.mb} MB each{" "}
          {f.minPixels ? "· " + f.minPixels + "px minimum" : ""} {f.orientation !== "any" && "· " + f.orientation}
        </small>
        {list.map((pic, i) => {
          function patch(changes: Partial<Picture>) {
            change(
              f,
              list.map((p) => (p === pic ? { ...pic, ...changes } : p)),
            );
          }
          const problem = photoWarning(f, pic, images[pic.asset]);
          return (
            <div className="pd-shot" key={pic.asset}>
              <Crop pic={pic} field={f} photo={images[pic.asset]} />
              <div className="pd-actions">
                <strong>#{i + 1}</strong>
                <button
                  type="button"
                  aria-label={"Rotate photo " + (i + 1)}
                  onClick={() => patch({ rotation: (pic.rotation + 90) % 360 })}
                >
                  <RotateCw size={16} />
                </button>
                {max > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={!i}
                      aria-label={"Move photo " + (i + 1) + " earlier"}
                      onClick={() => change(f, swap(list, i, i - 1))}
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={i === list.length - 1}
                      aria-label={"Move photo " + (i + 1) + " later"}
                      onClick={() => change(f, swap(list, i, i + 1))}
                    >
                      <ArrowDown size={16} />
                    </button>
                  </>
                )}
                <button type="button" onClick={() => patch(defaults)}>
                  Reset
                </button>
                <button type="button" onClick={() => void remove(f, pic)}>
                  <Trash2 size={15} />
                  Remove
                </button>
              </div>
              <small>Remove to replace a photo. Its caption moves with it.</small>
              <label>
                Photo fit
                <select value={pic.fit} onChange={(e) => patch({ fit: e.target.value as Picture["fit"] })}>
                  <option value="cover">Fill & crop</option>
                  <option value="contain">Fit entire image</option>
                </select>
              </label>
              {(["zoom", "x", "y"] as const).map((k) => (
                <label key={k}>
                  {k === "x" ? "Horizontal position" : k === "y" ? "Vertical position" : "Zoom"}
                  <input
                    type="range"
                    min={k === "zoom" ? 1 : 0}
                    max={k === "zoom" ? 4 : 1}
                    value={pic[k]}
                    step=".01"
                    onChange={(e) => patch({ [k]: Number(e.target.value) })}
                  />
                </label>
              ))}
              {problem && <p role="alert">{problem}</p>}
              {f.captions && (
                <label>
                  Caption {i + 1}
                  <input
                    value={pic.caption}
                    maxLength={180}
                    onChange={(e) => patch({ caption: e.target.value })}
                  />
                </label>
              )}
            </div>
          );
        })}
        {list.length < max && (
          <label className="pd-file">
            <ImagePlus size={18} />
            {path ? "Choose photo" : "Try a local sample"}
            <input
              type="file"
              disabled={!!retry}
              accept="image/jpeg,image/png,image/webp"
              aria-label={f.label}
              multiple={max > 1}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void upload(f, files);
              }}
            />
          </label>
        )}
        {path && list.length < max && (
          <label className="pd-file pd-camera">
            Take a photo
            <input
              type="file"
              disabled={!!retry}
              capture="environment"
              accept="image/jpeg,image/png,image/webp"
              aria-label={"Camera for " + f.label}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void upload(f, files);
              }}
            />
          </label>
        )}
        {f.extra > 0 && (
          <small>
            Includes {f.included} · {price(f.extra)} per additional photo
          </small>
        )}
      </>
    );
  }
  return (
    <div ref={box} className="pd pd-designer">
      <div>
        <span className="pd-kicker">Personalization</span>
        <h3>{c.title}</h3>
        <p>{c.instructions}</p>
        {c.lead && <small>Preparation · {c.lead}</small>}
      </div>
      {c.example && <img className="pd-example" src={c.example} alt="Example design" />}
      {active.some(imageField) && <small>20 photos per design · 40 MB total · 50 megapixels per image</small>}
      {c.tips && <small>{c.tips}</small>}
      <fieldset disabled={busy} className="pd-stack">
        {active.map((f) => {
          const val = String(answers[f.id] || "");
          const selected = values(answers, f);
          const label = (
            <>
              {f.label}
              {f.required ? " *" : " (optional)"}
              {f.fee > 0 && " +" + price(f.fee)}
            </>
          );
          return (
            <div className="pd-field" key={f.id} data-answer={f.id}>
              {f.type !== "checkbox" && <strong>{label}</strong>}
              {f.hint && <small>{f.hint}</small>}
              {f.placeholder && !["message", "text", "number"].includes(f.type) && (
                <small>Example · {f.placeholder}</small>
              )}
              {imageField(f) ? (
                gallery(f)
              ) : f.type === "checkbox" ? (
                <label className="pd-check">
                  <input
                    type="checkbox"
                    checked={val === "yes"}
                    onChange={(e) => change(f, e.target.checked ? "yes" : "")}
                  />
                  {label}
                </label>
              ) : f.type === "message" ? (
                <textarea
                  aria-label={f.label}
                  placeholder={f.placeholder}
                  rows={3}
                  value={val}
                  maxLength={f.max || 1000}
                  onChange={(e) => change(f, e.target.value)}
                />
              ) : f.options.length ? (
                <div className="pd-actions" role="group" aria-label={f.label}>
                  {f.options.map((o) => {
                    const on = selected.includes(o.id);
                    return (
                      <button
                        type="button"
                        key={o.id}
                        aria-pressed={on}
                        style={{ fontFamily: o.font }}
                        onClick={() =>
                          change(
                            f,
                            f.type === "multi"
                              ? on
                                ? selected.filter((v) => v !== o.id)
                                : [...selected, o.id]
                              : on
                                ? ""
                                : o.id,
                          )
                        }
                      >
                        {o.image && <img className="pd-icon" src={o.image} alt="" />}
                        {o.swatch && <i className="pd-dot" style={{ backgroundColor: o.swatch }} />}
                        {o.label}
                        {o.fee > 0 && " +" + price(o.fee)}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  aria-label={f.label}
                  type={f.type === "date" ? "date" : "text"}
                  inputMode={f.type === "number" ? "numeric" : undefined}
                  placeholder={f.placeholder}
                  value={val}
                  maxLength={f.type === "number" ? 16 : f.max || 1000}
                  onChange={(e) => change(f, e.target.value)}
                />
              )}
              {["message", "text", "number"].includes(f.type) && (f.min || f.max) ? (
                <small>
                  {f.min || 0}–{f.max || (f.type === "number" ? 1000000 : 1000)}{" "}
                  {f.type === "number" ? "" : "characters"}
                </small>
              ) : null}
            </div>
          );
        })}
      </fieldset>
      {busy && (
        <div className="pd-actions" role="status">
          {controller.current ? (
            <>
              <progress max={100} value={progress} />
              <button type="button" onClick={() => controller.current?.abort()}>
                Cancel upload
              </button>
            </>
          ) : (
            "Saving…"
          )}
        </div>
      )}
      {retry && (
        <div className="pd-actions">
          <button type="button" onClick={() => upload(retry.field, retry.files)}>
            Retry upload
          </button>
          <button
            type="button"
            onClick={() => {
              retryWith(null);
              fail("");
            }}
          >
            Discard failed selection
          </button>
        </div>
      )}
      {photoError}
      <Proof config={c} answers={normalized} images={images} color={color} size={size} />
      <Bill base={base} charges={fees(c, normalized)} quantity={quantity} />
      {c.proof && (
        <label className="pd-check" data-answer="proof">
          <input type="checkbox" checked={confirmed} disabled={busy} onChange={(e) => confirm(e.target.checked)} />
          I checked my spelling, images and layout
        </label>
      )}
      {!path ? (
        <small>Sample photos stay on your device. They are never added to the product.</small>
      ) : (
        <small>
          <ShieldCheck size={15} />
          Private to this purchase. The seller receives your design to make the order. Unordered drafts expire
          after 7 days. Keep this browser tab for guest designs. Ordered artwork is retained for fulfillment and
          support.
        </small>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
});
