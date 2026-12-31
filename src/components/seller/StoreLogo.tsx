import { Guided } from "./fields/Field";
import { useEffect, useRef, useState } from "react";
import { Crop, ImagePlus, Move, RotateCcw, Trash2, Upload, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import "./store-logo.css";

const size = 512;
const initial = { x: 0, y: 0, zoom: 1 };
type Source = { image: HTMLImageElement; position: typeof initial };
export type LogoDraft = Source & { file: File };

function CropDialog({
  source,
  close,
  apply,
}: {
  source: Source;
  close: () => void;
  apply: (draft: LogoDraft) => void;
}) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const drag = useRef<{ id: number; x: number; y: number }>();
  const [position, setPosition] = useState(source.position);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { image } = source;
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const fill = longest / Math.min(image.naturalWidth, image.naturalHeight);
  const { x, y, zoom } = position;
  const width = (size * image.naturalWidth) / longest;
  const height = (size * image.naturalHeight) / longest;

  // All pan offsets are in output pixels, independent of the visible canvas size.
  function move(left: number, top: number, scale = zoom) {
    function bound(value: number, edge: number) {
      const max = Math.max(0, (edge * scale - size) / 2);
      return Math.max(-max, Math.min(max, value));
    }
    setPosition({ x: bound(left, width), y: bound(top, height), zoom: scale });
  }

  useEffect(() => {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Your browser could not open the image editor.");
      return;
    }
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      (size - width * zoom) / 2 + x,
      (size - height * zoom) / 2 + y,
      width * zoom,
      height * zoom,
    );
  }, [canvas, image, width, height, x, y, zoom]);

  function finish() {
    if (!canvas) return;
    setBusy(true);
    canvas.toBlob((blob) => {
      if (!blob) {
        setBusy(false);
        setError("Could not prepare this crop. Choose another image.");
        return;
      }
      apply({ image, position, file: new File([blob], "store-logo.png", { type: "image/png" }) });
    }, "image/png");
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent className="logo-editor">
        <DialogTitle className="flex items-center gap-2">
          <Crop size={20} />
          Crop store logo
        </DialogTitle>
        <DialogDescription>Zoom in, then drag or use the arrow keys to position your logo.</DialogDescription>
        <div className="logo-frame">
          <canvas
            ref={setCanvas}
            width={size}
            height={size}
            tabIndex={0}
            aria-label="Logo crop preview"
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
            }}
            onLostPointerCapture={() => {
              drag.current = undefined;
            }}
            onPointerMove={(e) => {
              const start = drag.current;
              if (!start || e.pointerId !== start.id) return;
              const factor = size / e.currentTarget.getBoundingClientRect().width;
              move(x + (e.clientX - start.x) * factor, y + (e.clientY - start.y) * factor);
              start.x = e.clientX;
              start.y = e.clientY;
            }}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 32 : 6;
              const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
              const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
              if (dx || dy) {
                e.preventDefault();
                move(x + dx, y + dy);
              }
            }}
          />
        </div>
        <div className="flex items-center gap-3 text-sm">
          <ZoomIn size={18} /><Guided inline guide="zoom"/>
          <input
            className="min-w-0 flex-1"
            type="range"
            aria-label="Zoom"
            min="1"
            max={Math.max(4, Math.ceil(fill))}
            step="0.01"
            value={zoom}
            onChange={(e) => {
              const scale = e.target.valueAsNumber;
              move((x * scale) / zoom, (y * scale) / zoom, scale);
            }}
          />
          <span className="w-14 text-right tabular-nums">{Math.round(zoom * 100)}%</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPosition(initial)}>
              <RotateCcw />
              Reset
            </Button>
            {fill > 1 && (
              <Button type="button" variant="outline" size="sm" onClick={() => move(0, 0, fill)}>
                <Move />
                Fill
              </Button>
            )}
          </div>
          <small>512 × 512 PNG</small>
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" disabled={busy || !canvas || !!error} onClick={finish}>
            Apply crop
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

type Props = {
  url: string;
  draft: LogoDraft | null;
  change: (url: string, draft: LogoDraft | null) => void;
  loading: boolean;
  onLoading: (value: boolean) => void;
  website?: { name: string; monogram: string };
};
export default function StoreLogo({ url, draft, change, loading, onLoading, website }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  useEffect(() => {
    if (!draft) {
      setPreview("");
      return;
    }
    const next = URL.createObjectURL(draft.file);
    setPreview(next);
    return () => URL.revokeObjectURL(next);
  }, [draft]);
  async function choose(file: File) {
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a PNG, JPEG or WebP file up to 5 MB.");
      return;
    }
    onLoading(true);
    const src = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = src;
      await image.decode();
      setSource({ image, position: initial });
    } catch {
      setError("This file could not be opened. Choose a different image.");
    } finally {
      URL.revokeObjectURL(src);
      onLoading(false);
    }
  }
  const src = draft ? preview : /^https?:\/\//i.test(url) ? url : "";
  return (
    <div className="store-logo">
      {!website && <span className="font-medium">Store logo</span>}
      <div className="store-logo-row">
        <div className="store-logo-preview">
          {src && src !== failed ? (
            <img src={src} alt="Store logo preview" onError={() => setFailed(src)} />
          ) : website ? (
            <img src={website.monogram} alt="Default store monogram" />
          ) : (
            <ImagePlus size={27} />
          )}
        </div>
        <div className="min-w-0">
          {website && <div className="sw-brand-name"><strong>{website.name}</strong><Guided inline guide="logo"><span>Store logo</span></Guided></div>}
          <input
            type="file"
            hidden
            ref={picker}
            aria-label="Choose store logo"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void choose(file);
            }}
          />
          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => picker.current?.click()}
            >
              <Upload />
              {loading ? "Opening…" : url || draft ? "Replace logo" : "Upload logo"}
            </Button>
            {draft && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={loading}
                onClick={() => setSource(draft)}
              >
                <Crop />
                Edit crop
              </Button>
            )}
            {(url || draft) && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-red-700"
                disabled={loading}
                onClick={() => {
                  change("", null);
                  setError("");
                }}
              >
                <Trash2 />
                Remove
              </Button>
            )}
          </div>
          {!website && <p className="sd-hint mt-2">PNG, JPEG or WebP · Up to 5 MB</p>}
          {draft && !website && <p className="mt-1 text-xs text-primary">Crop ready. Save changes to publish.</p>}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {website && src && failed === src && <p role="alert">This logo could not load. Try another photo or URL.</p>}
      {draft ? (
        <button
          className="sd-link"
          type="button"
          onClick={() => {
            change(url, null);
            setError("");
          }}
        >
          Discard crop
        </button>
      ) : (
        <details>
          <summary className="text-sm text-primary">Use a logo URL</summary>
          <Guided guide="logoUrl"><Input
            type="url"
            aria-label="Logo URL (optional)"
            className="mt-2"
            placeholder="https://"
            value={url}
            onChange={(e) => {
              change(e.target.value, null);
              setError("");
            }}
          /></Guided>
        </details>
      )}
      {source && (
        <CropDialog
          source={source}
          close={() => setSource(null)}
          apply={(next) => {
            change(url, next);
            setSource(null);
          }}
        />
      )}
    </div>
  );
}
