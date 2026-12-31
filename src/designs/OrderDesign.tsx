import { useRef, useState } from "react";
import { toast } from "sonner";
import { request, type CartItemApi } from "@/services/api";
import { usePhotos } from "./usePhotos";
import { Proof, Bill } from "./Proof";
import { type Photo, type Design, photos, labelFor, visible, imageField } from "./model";
const labels: Record<string, string> = {
  received: "Artwork received",
  producing: "In production",
  ready: "Ready to pack",
};
type Props = { item: CartItemApi; index: number; order: string; slug?: string; closed?: boolean };
export function OrderDesign({ item, index, order, slug, closed }: Props) {
  const [d, set] = useState<Design>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const path =
    (slug ? "/api/public/" + slug + "/account" : "/api/seller") +
    "/orders/" +
    order +
    "/items/" +
    (item.lineId || item._id) +
    "/design";
  async function load(stage?: string) {
    wait(true);
    fail("");
    try {
      set(
        await request<Design>(
          path + (stage ? "/stage" : ""),
          stage ? { method: "POST", body: JSON.stringify({ stage }) } : {},
        ),
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="pd pd-job"
      onToggle={(e) => {
        if (e.currentTarget.open && !d && !busy) void load();
      }}
    >
      <summary>Personalized · View design {index + 1}</summary>
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => load()}>
            Retry
          </button>
        </p>
      )}
      {busy && <p role="status">Updating…</p>}
      {d && (
        <>
          <Sheet d={d} item={item} index={index} path={path} seller={!slug} order={order} />
          <div className="pd-actions">
            {d.history?.map((h) => (
              <span key={h.stage}>
                ✓ {labels[h.stage]} · {new Date(h.at).toLocaleDateString()}
              </span>
            ))}
          </div>
          {!slug && !closed && d.stage !== "ready" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => load(d.stage === "producing" ? "ready" : "producing")}
            >
              Mark {d.stage === "producing" ? "ready to pack" : "in production"}
            </button>
          )}
        </>
      )}
    </details>
  );
}
function Sheet({
  item,
  d,
  index,
  path,
  seller,
  order,
}: {
  item: CartItemApi;
  d: Design;
  index: number;
  path: string;
  seller: boolean;
  order: string;
}) {
  const { images, error } = usePhotos(path, d.config, d.answers);
  const box = useRef<HTMLDivElement>(null);
  const file = "job-" + order + "-line-" + (index + 1);
  function download(uri: string, name: string) {
    const a = document.createElement("a");
    a.href = uri;
    a.download = file + "-" + name;
    a.click();
  }
  async function original(asset: string, name: string) {
    try {
      const { image } = await request<Photo>(path + "/assets/" + asset + "?download=1");
      download(image, name + "." + image.split(";")[0].split("/")[1]);
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  function print() {
    const node = box.current!;
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;inset:0;width:0;height:0;border:0";
    document.body.append(frame);
    const doc = frame.contentDocument!;
    doc.title = file;
    const copy = node.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("canvas").forEach((canvas, i) => {
      const img = doc.createElement("img");
      img.src = node.querySelectorAll("canvas")[i].toDataURL();
      img.style.maxWidth = "300px";
      canvas.replaceWith(img);
    });
    copy.querySelectorAll("button").forEach((b) => b.remove());
    doc.body.style.cssText = "font:14px/1.6 sans-serif;overflow-wrap:anywhere";
    doc.body.append(copy);
    frame.contentWindow!.onafterprint = () => frame.remove();
    Promise.all(Array.from(doc.images).map((i) => i.decode()))
      .then(() => frame.contentWindow?.print())
      .catch(() => {
        frame.remove();
        toast.error("Wait for preview images, then retry.");
      });
  }
  return (
    <div className="pd-stack">
      <div ref={box} className="pd-stack">
        <strong>
          #{order.slice(-8)} · Line {index + 1} · {item.quantity} × {item.name} {d.color} {d.size}
        </strong>
        <small>
          {d.config.lead} {d.confirmed ? " · Buyer confirmed proof" : " · Confirmation not requested"}{" "}
          {d.proofAt && new Date(d.proofAt).toLocaleString()}
        </small>
        <Proof {...d} images={images} download={seller ? file : undefined} />
        {error}
        {seller &&
          visible(d.config.fields, d.answers).map((f, i) => {
            if (!d.answers[f.id]) return null;
            if (!imageField(f))
              return (
                <button
                  type="button"
                  key={f.id}
                  onClick={() =>
                    navigator.clipboard
                      .writeText(labelFor(f, d.answers))
                      .then(() => toast.success("Answer copied"))
                      .catch(() => toast.error("Select the text above to copy it."))
                  }
                >
                  Copy {f.label}
                </button>
              );
            return photos(d.answers, f).map((pic, j) => {
              const img = images[pic.asset],
                name =
                  "field-" +
                  (i + 1) +
                  "-" +
                  f.label.replace(/[^A-Za-z0-9-]/g, "_").slice(0, 30) +
                  "-" +
                  String(j + 1).padStart(2, "0");
              return (
                <div key={pic.asset}>
                  <strong>
                    {f.label} #{j + 1} · {pic.caption}
                  </strong>
                  {img && (
                    <small>
                      {" "}
                      {img.width} × {img.height}px · {pic.rotation}° · {pic.fit} · {f.ratio} · zoom {pic.zoom} ·
                      position {pic.x}, {pic.y}
                    </small>
                  )}
                  <div className="pd-actions">
                    <button type="button" onClick={() => original(pic.asset, name)}>
                      Download original artwork #{j + 1}
                    </button>
                    {img && (
                      <button type="button" onClick={() => download(img.image, name + "-preview.webp")}>
                        Download photo preview
                      </button>
                    )}
                  </div>
                </div>
              );
            });
          })}
        {seller &&
          d.config.mockups
            .filter((m) => (!m.size || m.size === d.size) && (!m.color || m.color === d.color))
            .map((m) => (
              <div key={m.id}>
                {m.name} · left, top, width, height
                {m.zones.map((z) => (
                  <p key={z.id}>
                    {d.config.fields.find((f) => f.id === z.field)?.label} #{z.index + 1} ·{" "}
                    {[z.x, z.y, z.w, z.h].map((v) => (100 * v).toFixed(1) + "%").join(", ")} · {z.align}
                  </p>
                ))}
              </div>
            ))}
        <Bill charges={d.charges} quantity={item.quantity} base={d.variantPrice} />
        {item.lineAmount !== undefined && <strong>Order line ₹{item.lineAmount}</strong>}
      </div>
      {seller && (
        <button type="button" onClick={print}>
          Print job sheet
        </button>
      )}
    </div>
  );
}
