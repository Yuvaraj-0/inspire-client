import { useEffect, useRef, useState } from "react";
import {
  type Answers,
  type Config,
  type Picture,
  type Photo,
  type Mockup,
  type Field,
  labelFor,
  photos,
  ratio,
  visible,
  price,
  type Charge,
  imageField,
} from "./model";
import "./design.css";

const picture = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
function draw(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  pic: Picture,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const rotated = pic.rotation % 180 !== 0;
  const iw = rotated ? img.height : img.width,
    ih = rotated ? img.width : img.height;
  const scale = (pic.fit === "cover" ? Math.max : Math.min)(w / iw, h / ih) * pic.zoom;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x + (w - iw * scale) * pic.x + (iw * scale) / 2, y + (h - ih * scale) * pic.y + (ih * scale) / 2);
  ctx.rotate((pic.rotation * Math.PI) / 180);
  ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
  ctx.restore();
}
type Data = { config: Config; answers: Answers; images: Record<string, Photo>; color: string; size: string };
export function Crop({ pic, photo, field }: { pic: Picture; photo?: Photo; field: Field }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!photo) return;
    let alive = true;
    picture(photo.image)
      .then((img) => {
        if (!alive || !canvas.current) return;
        const r = ratio(field, pic, photo);
        const c = canvas.current;
        c.width = Math.max(1, Math.min(650, 650 * r));
        c.height = Math.max(1, Math.min(650, 650 / r));
        draw(c.getContext("2d")!, img, pic, 0, 0, c.width, c.height);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pic, photo, field]);
  return <canvas ref={canvas} aria-label={field.label + " crop"} className="pd-crop" />;
}
function Surface({
  mock,
  config,
  images,
  answers,
  download,
}: { mock: Mockup; download?: string } & Pick<Data, "config" | "answers" | "images">) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [warning, warn] = useState(""),
    [ready, set] = useState(false);
  useEffect(() => {
    let alive = true;
    async function render() {
      set(false);
      warn("");
      const base = await picture(mock.image);
      if (!alive || !canvas.current) return;
      const target = canvas.current;
      const scale = Math.min(1, 1200 / Math.max(base.width, base.height));
      target.width = base.width * scale;
      target.height = base.height * scale;
      const ctx = target.getContext("2d")!;
      ctx.drawImage(base, 0, 0, target.width, target.height);
      const fields = visible(config.fields, answers);
      let complete = true;
      for (const area of mock.zones) {
        const field = fields.find((f) => f.id === area.field);
        if (!field) continue;
        const x = target.width * area.x,
          y = target.height * area.y,
          w = target.width * area.w,
          h = target.height * area.h;
        const pic = photos(answers, field)[area.index];
        if (pic && images[pic.asset]) {
          const img = await picture(images[pic.asset].image);
          if (!alive) return;
          draw(ctx, img, pic, x, y, w, h);
        } else if (!imageField(field) && answers[field.id]) {
          const option = (id?: string) =>
            fields.find((f) => f.id === id)?.options.find((o) => o.id === answers[id!]);
          const text = labelFor(field, answers);
          const font = option(area.fontField)?.font || "sans-serif";
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, w, h);
          ctx.clip();
          ctx.fillStyle = option(area.colorField)?.swatch || "#152733";
          ctx.textAlign = area.align;
          ctx.textBaseline = "middle";
          let px = Math.max(1, Math.floor(h * 0.65));
          ctx.font = px + "px " + font;
          if (ctx.measureText(text).width > w) {
            px = Math.floor((px * w) / ctx.measureText(text).width);
            if (px < target.width * 0.011)
              warn("Text may be too small. Shorten it or request a larger print area.");
            ctx.font = Math.max(1, px) + "px " + font;
          }
          ctx.fillText(text, x + (area.align === "center" ? w / 2 : area.align === "right" ? w : 0), y + h / 2, w);
          ctx.restore();
        } else if (!download) {
          ctx.strokeStyle = "#4365b4";
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(x, y, w, h);
          ctx.setLineDash([]);
        }
        if (pic && !images[pic.asset]) complete = false;
      }
      if (alive) set(complete);
    }
    render().catch(() => {
      if (alive) warn("Mockup unavailable. Review the photos and choices below.");
    });
    return () => {
      alive = false;
    };
  }, [mock, config, images, answers, download]);
  return (
    <div>
      <canvas ref={canvas} className="pd-canvas" aria-label={mock.name + " preview"} />
      {warning && <small role="status">{warning}</small>}
      {download && ready && (
        <button
          type="button"
          onClick={() => {
            const a = document.createElement("a");
            a.href = canvas.current!.toDataURL("image/png");
            a.download = download + "-preview.png";
            a.click();
          }}
        >
          Download preview
        </button>
      )}
    </div>
  );
}
export function Proof({
  config,
  answers,
  images,
  color,
  size,
  download,
  summary = true,
}: Data & { download?: string; summary?: boolean }) {
  const [active, show] = useState("");
  const views = config.mockups.filter((m) => (!m.color || m.color === color) && (!m.size || m.size === size));
  const selected = views.find((v) => v.id === active) || views[0];
  return (
    <div className="pd-proof">
      {selected && (
        <>
          <div className="pd-actions">
            {views.map((v) => (
              <button key={v.id} type="button" aria-pressed={selected.id === v.id} onClick={() => show(v.id)}>
                {v.name}
              </button>
            ))}
          </div>
          <Surface
            mock={selected}
            config={config}
            images={images}
            answers={answers}
            download={
              download
                ? download +
                  "-" +
                  (views.indexOf(selected) + 1) +
                  "-" +
                  selected.name.replace(/[^a-z0-9_-]/gi, "_").slice(0, 35)
                : undefined
            }
          />
          <small>Approximate preview. Print colors and placement may vary.</small>
        </>
      )}
      {summary &&
        visible(config.fields, answers)
          .filter((f) => answers[f.id]?.length)
          .map((f) => (
            <div key={f.id} className="pd-answer">
              <strong>{f.label}</strong>
              {imageField(f) ? (
                <div className="pd-strip">
                  {photos(answers, f).map((p, i) => (
                    <figure key={p.asset}>
                      {images[p.asset] && <Crop field={f} pic={p} photo={images[p.asset]} />}
                      <figcaption>
                        {i + 1} · {p.caption || f.label}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <span>{labelFor(f, answers)}</span>
              )}
            </div>
          ))}
    </div>
  );
}
export function Bill({ base, charges, quantity }: { base: number; charges: Charge[]; quantity: number }) {
  const unit = charges.reduce((v, row) => v + row.amount, Math.round(base * 100));
  return (
    <div className="pd-prices" aria-live="polite">
      <div>
        Product <span>{price(Math.round(base * 100))}</span>
      </div>
      {charges.map((r, i) => (
        <div key={i}>
          {r.label} <span>+ {price(r.amount)}</span>
        </div>
      ))}
      <div>
        <b>
          {quantity} × {price(unit)}
        </b>
        <b>{price(unit * quantity)}</b>
      </div>
    </div>
  );
}
