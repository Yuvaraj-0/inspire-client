import { InspectedSlide, previewRow } from "@/lib/previewRows";
import { useContext, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useRotation } from "./useRotation";
import { useDesign } from "./types";
import type { HomeProps } from "./registry";
import { imageOf } from "./presentation";

export function HeroStage({
  shop,
  children,
  className = "sf-hero",
}: {
  shop: HomeProps;
  children: (active: HomeProps, spotlight?: { slot: number; set: (i: number) => void }) => ReactNode;
  className?: string;
}) {
  const { website, products } = shop;
  const { hero, homepage } = website;
  const { preview } = useDesign();
  const [current, set] = useState(0);
  const swipe = useRef<[number, number]>();
  const banners = homepage?.showPromotionalBanners
    ? homepage.promotionalBanners.filter((b) => b.image || b.heading)
    : [];
  const cover = products.find(imageOf);
  const firstPhoto = hero?.desktopImage || hero?.mobileImage || (cover && imageOf(cover));
  // In Eclipse the first spotlight accompanies the seller's cover. Keep subsequent
  // product photos and the numbered deck on the same slide unless ads take over.
  const syncDeck =
    website.template.id === "eclipse" && !banners.length && homepage?.showPromotionalBanners !== false;
  const productSlides = syncDeck
    ? products.slice(1)
    : products.filter((p) => imageOf(p) && imageOf(p) !== firstPhoto).slice(0, 4);
  const slides = banners.length
    ? banners
    : homepage?.showPromotionalBanners === false
      ? []
      : productSlides.map((p) => ({
          image: imageOf(p),
          alt: p.name,
          heading: p.name,
          description: p.category,
          buttonText: website.labels?.featureLink || "View product",
          buttonLink: "/products/" + p.id,
        }));
  const count = slides.length + 1;
  const inspected = useContext(InspectedSlide);
  const index = preview && inspected ? banners.findIndex(b => previewRow(b) === inspected) + 1 : current % count;
  const slide = slides[index - 1];
  const seconds = homepage?.slideSeconds ?? 6;
  const { ref, running, pause, toggle } = useRotation<HTMLElement>(
    count > 1 && !preview && homepage?.autoplay !== false && !!hero?.enabled,
    () => set((i) => (i + 1) % count),
    seconds,
  );
  if (!hero?.enabled) return null;
  const content = slide
    ? {
        ...shop,
        website: {
          ...website,
          hero: {
            ...hero,
            alt: slide.image ? slide.alt : hero.alt,
            desktopImage: slide.image || hero.desktopImage,
            mobileImage: slide.image ? "" : hero.mobileImage,
            heading: slide.heading || hero.heading,
            subheading: slide.description,
            buttonLink: slide.buttonLink || "/products",
            buttonText: slide.buttonText || "Explore collection",
          },
        },
      }
    : shop;
  // Orbit has room for direct thumbnail navigation on wider covers.
  const frames = website.template.id === "orbit" && count > 1 && count <= 5
    ? [firstPhoto, ...slides.map(item => item.image)]
    : [];
  const move = (dir: number) => {
    pause(true);
    set((index + dir + count) % count);
  };
  function end(e: TouchEvent) {
    if (!swipe.current || count < 2) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipe.current[0],
      dy = t.clientY - swipe.current[1];
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
  }
  return (
    <section
      className={className}
      ref={ref}
      aria-label="Store highlights"
      data-slide={index}
      onTouchStart={(e) => {
        swipe.current = [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={end}
    >
      {children(content, syncDeck ? { slot: index, set: (i) => move(i - index) } : undefined)}
      {count > 1 && (
        <div className="sf-reel" role="group" aria-label="Banner slides">
          <button aria-label="Previous banner" onClick={() => move(-1)}>
            <ArrowLeft size={17} />
          </button>
          {frames.length > 0 && frames.every(Boolean) && (
            <div className="orbit-frames">
              {frames.map((url, n) => (
                <button key={n} type="button" aria-label={"Show banner " + (n + 1)}
                  aria-pressed={n === index} onClick={() => move(n - index)}>
                  <img alt="" src={url} loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}
          <span aria-live={running ? "off" : "polite"}>
            {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
          {toggle("banners")}
          <button aria-label="Next banner" onClick={() => move(1)}>
            <ArrowRight size={17} />
          </button>
          {running && <i key={index} style={{ animationDuration: seconds + "s" }} />}
        </div>
      )}
    </section>
  );
}

export function Announcement({ text, href }: { text: string; href?: string }) {
  const messages = text
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const [i, set] = useState(0);
  const { preview } = useDesign();
  const { ref, toggle } = useRotation<HTMLDivElement>(!preview && messages.length > 1, () =>
    set((n) => n + 1),
  );
  const message = messages[i % messages.length] || text;
  return (
    <div className="sf-messages" ref={ref}>
      {href ? <Link to={href}>{message} ↗</Link> : <span>{message}</span>}
      {toggle("announcements")}
    </div>
  );
}
