import { useRotation } from "./useRotation";
import { useState, useRef } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { ProductImage } from "@/pages/storefront/Theme";
import { useDesign } from "./types";
export function ProductGallery({
  images,
  name,
  compact,
  autoplay,
  seconds,
}: {
  autoplay?: boolean;
  seconds?: number;
  images: string[];
  name: string;
  compact?: boolean;
}) {
  const { layout } = useDesign();
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<[number, number]>();
  const [current, set] = useState(0);
  const [zoom, magnify] = useState(false);
  const index = current % (images.length || 1);
  const src = images[index];
  const rotation = useRotation<HTMLDivElement>(
    !compact && autoplay !== false && images.length > 1,
    () => set((i) => (i + 1) % images.length),
    seconds,
  );
  const step = (n: number) => {
    if (images.length < 2) return;
    rotation.pause(true);
    magnify(false);
    set((index + n + images.length) % images.length);
  };
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      touch.current = [t.clientX, t.clientY];
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const t = e.changedTouches[0];
      if (!touch.current || images.length < 2 || zoom) return;
      const dx = t.clientX - touch.current[0],
        dy = t.clientY - touch.current[1];
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    },
  };
  function enlarge(i: number) {
    rotation.pause(true);
    set(i);
    magnify(false);
    dialog.current?.showModal();
  }
  const controls = images.length > 1 && (
    <div className="sf-photo-nav">
      <button aria-label="Previous photo" onClick={() => step(-1)}>
        <ChevronLeft />
      </button>
      <span aria-live={rotation.running ? "off" : "polite"}>
        {index + 1} / {images.length}
      </span>
      {rotation.toggle("photos")}
      <button aria-label="Next photo" onClick={() => step(1)}>
        <ChevronRight />
      </button>
    </div>
  );
  const photo = (
    <button className="sf-photo" aria-label={"Enlarge " + name} {...swipe} onClick={() => enlarge(index)}>
      <ProductImage hero src={src} alt={name} />
      <ZoomIn size={40} />
    </button>
  );
  const thumbs = images.length > 1 && (
    <div className="sf-thumbs">
      {images.map((src, i) => (
        <button
          key={src}
          aria-label={"Show photo " + (i + 1)}
          aria-pressed={i === index}
          onClick={() => {
            rotation.pause(true);
            set(i);
          }}
        >
          <ProductImage src={src} />
        </button>
      ))}
    </div>
  );
  const extra = images.length > 1 && (
    <div className="sf-extra">
      {images.map(
        (src, i) =>
          i !== index && (
            <button
              key={src}
              className="sf-extra-shot"
              onClick={() => enlarge(i)}
              aria-label={"Enlarge photo " + (i + 1)}
            >
              <ProductImage src={src} />
            </button>
          ),
      )}
    </div>
  );
  if (!layout) return null;
  const { Gallery } = layout;
  return (
    <div className="sf-gallery" ref={rotation.ref}>
      {src ? (
        <>
          {compact ? (
            <>
              {photo}
              {controls}
            </>
          ) : (
            <Gallery
              photo={photo}
              controls={controls}
              thumbs={thumbs}
              extra={extra}
              count={images.length}
              position={index}
            />
          )}
          <dialog
            ref={dialog}
            onClick={(e) => {
              if (e.target === e.currentTarget) e.currentTarget.close();
            }}
            aria-label={name + " gallery"}
            onClose={() => magnify(false)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") step(1);
              if (e.key === "ArrowLeft") step(-1);
            }}
          >
            <button
              className={"sf-enlarged" + (zoom ? " magnified" : "")}
              aria-pressed={zoom}
              aria-label="Magnify photo"
              {...swipe}
              onClick={() => magnify(!zoom)}
              onPointerMove={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty(
                  "--focus-x",
                  (100 * (e.clientX - box.left)) / box.width + "%",
                );
                e.currentTarget.style.setProperty(
                  "--focus-y",
                  (100 * (e.clientY - box.top)) / box.height + "%",
                );
              }}
            >
              <ProductImage src={src} hero />
            </button>
            <div className="sf-photo-nav">
              {controls}
              <button aria-label="Close gallery" onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </div>
          </dialog>
        </>
      ) : (
        <div className="sf-photo" aria-label="No product photo">
          <ProductImage />
        </div>
      )}
    </div>
  );
}
