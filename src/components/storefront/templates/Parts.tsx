import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { imageOf } from "./presentation";
import { ProductGrid, ProductImage } from "@/pages/storefront/Theme";
import { design, type HomeProps } from "./registry";
import { useDesign } from "./types";
import { HeroStage } from "./Motion";
import { useRotation } from "./useRotation";
import { HeroText } from "./Primitives";

export function Hero(props: { shop: HomeProps; children?: ReactNode; label?: string; spot?: boolean }) {
  return <HeroStage shop={props.shop}>{(shop) => <HeroContent {...props} shop={shop} />}</HeroStage>;
}
function HeroContent({
  shop: { store, website, products },
  children,
  label,
  spot = false,
}: {
  shop: HomeProps;
  children?: ReactNode;
  label?: string;
  spot?: boolean;
}) {
  const { hero } = website;
  label = website.accents?.[website.template.id]?.caption || label;
  if (!hero?.enabled) return null;
  const root = "/s/" + store.slug;
  const cover = products.find(imageOf);
  const banner = hero.desktopImage || hero.mobileImage;
  return (
    <>
      <div className="sf-copy" style={{ textAlign: hero.textAlignment }}>
        {spot && <svg className="orbit-path" viewBox="0 0 260 520" fill="none" aria-hidden>
          {[0,1,2].map(i=><ellipse key={i} cx="274" cy="260" rx={190 + i*21} ry={300 + i*22} />)}
          <path d="M87 132q2 14 15 15-13 2-15 15-2-13-15-15 13-1 15-15M56 334q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9"/>
        </svg>}
        <div className="sf-eyebrow">
          <span />
          {label || (products.length ? "New arrivals" : "Welcome")}
        </div>
        <HeroText
          heading={hero.heading || (products.length ? "The latest collection" : store.name)}
          description={hero.subheading}
          dot={!hero.heading}
        />
        <Link className="sf-button" to={root + (hero.buttonLink || "/products")}>
          {hero.buttonText || "Shop all products"}
          <ArrowRight size={18} />
        </Link>
      </div>
      <div className="sf-cover">
        <ProductImage src={banner || (cover && imageOf(cover))} mobile={hero.mobileImage} alt={hero.alt} hero />
        {spot && !banner && cover && (
          <Link className="sf-spot" to={root + "/products/" + cover.id}>
            {website.labels?.featureLink || "View product"} <ArrowUpRight size={17} />
          </Link>
        )}
      </div>
      {children}
    </>
  );
}

export function Categories({
  shop: { store, website, products },
  photos = false,
}: {
  shop: HomeProps;
  photos?: boolean;
}) {
  const choices = website.homepage?.featuredCategorySections || [];
  const map = new Map(products.map((p) => [p.category, p]));
  const cats = choices.length
    ? choices.map((item) => item.category).filter((key) => map.has(key))
    : [...map.keys()];
  if (!cats.length) return null;
  const label = website.labels?.categories || design(website.template.id).collections;
  return (
    <nav aria-label={label} className="sf-categories">
      <strong>{label}</strong>
      {cats.map((category) => {
        const custom = choices.find((item) => item.category === category);
        return (
          <Link data-collection={category} to={"/s/" + store.slug + "/products?category=" + encodeURIComponent(category)} key={category}>
            {(photos || custom?.image) && (
              <span>
                <ProductImage alt={custom?.alt} src={custom?.image || imageOf(map.get(category)!)} />
              </span>
            )}
            {custom?.displayName || category}
          </Link>
        );
      })}
    </nav>
  );
}

export function Shelf({
  shop: { store, website, products },
  title,
  slider = false,
}: {
  shop: HomeProps;
  title?: string;
  slider?: boolean;
}) {
  const root = "/s/" + store.slug;
  const [bounds, setBounds] = useState({ before: false, after: false });
  const { preview } = useDesign();
  const { ref: shelf, toggle } = useRotation<HTMLElement>(
    slider && !preview && (bounds.before || bounds.after) && website.homepage?.autoplay !== false,
    () =>
      bounds.after
        ? scroll(1)
        : shelf.current?.querySelector(".sf-grid")?.scrollTo({ left: 0, behavior: "smooth" }),
    website.homepage?.slideSeconds,
  );
  useEffect(() => {
    if (!slider) return;
    const grid = shelf.current?.querySelector(".sf-grid");
    if (!grid) return;
    const update = () =>
      setBounds({
        before: grid.scrollLeft > 1,
        after: grid.scrollWidth - grid.clientWidth > grid.scrollLeft + 1,
      });
    const observer = new ResizeObserver(update);
    observer.observe(grid);
    grid.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      grid.removeEventListener("scroll", update);
    };
  }, [slider, products.length, shelf]);
  function scroll(dir: number) {
    const grid = shelf.current?.querySelector(".sf-grid");
    if (grid)
      grid.scrollBy({
        left: dir * grid.clientWidth * 0.8,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
  }
  const meta = design(website.template.id);
  const Icon = meta.symbol;
  return (
    <section ref={shelf} className={"sf-section sf-shelf" + (slider ? " sf-slider" : "")}>
      <div className="sf-row">
        <h2>{website.labels?.featured || title || meta.title}</h2>
        {!!products.length && (
          <div className="sf-shelf-actions">
            {slider && (bounds.before || bounds.after) && (
              <>
                <button disabled={!bounds.before} onClick={() => scroll(-1)} aria-label="Previous products">
                  <ChevronLeft />
                </button>
                {toggle("products")}
                <button disabled={!bounds.after} onClick={() => scroll(1)} aria-label="Next products">
                  <ChevronRight />
                </button>
              </>
            )}
            <Link to={root + "/products"}>
              {website.labels?.viewAll || "View all"} <ArrowRight size={17} />
            </Link>
          </div>
        )}
      </div>
      {products.length ? (
        <ProductGrid products={products.slice(0, 12)} root={root} />
      ) : (
        <div className="sf-empty">
          <Icon size={42} strokeWidth={1.2} />
          <p>{website.labels?.emptyCatalog || "No products are available yet."}</p>
        </div>
      )}
    </section>
  );
}

export function Story({
  shop: {
    store,
    products,
    website: { about, labels },
  },
}: {
  shop: HomeProps;
}) {
  const copy = about?.description || about?.brandStory || about?.mission;
  if (!about?.enabled || !copy) return null;
  const item = products.slice(1).find(imageOf);
  return (
    <section className="sf-story">
      <div>
        <ProductImage alt={about.alt} src={about.image || (item && imageOf(item))} />
      </div>
      <div>
        <h2>{about.heading || store.name}</h2>
        <p>{copy}</p>
        <Link to={"/s/" + store.slug + "/about"}>
          {labels?.storyLink || "Our story"} <ArrowUpRight size={18} />
        </Link>
      </div>
    </section>
  );
}

export function Spotlight({ shop: { products, store } }: { shop: HomeProps }) {
  const [index, set] = useState(0);
  const swipe = useRef<[number, number]>();
  const item = products[index % (products.length || 1)];
  if (!item) return null;
  return (
    <aside
      className="sf-spotlight"
      onTouchStart={(e) => {
        swipe.current = [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={(e) => {
        if (!swipe.current) return;
        const dx = e.changedTouches[0].clientX - swipe.current[0],
          dy = e.changedTouches[0].clientY - swipe.current[1];
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5)
          set((i) => (i + (dx < 0 ? 1 : -1) + products.length) % products.length);
      }}
    >
      <div>
        <ProductImage src={imageOf(item)} />
      </div>
      <div className="sf-spot-controls">
        <Link to={"/s/" + store.slug + "/products/" + item.id} aria-label="View spotlight product">
          {item.name}
          <ArrowUpRight size={18} />
        </Link>
        {products.length > 1 && (
          <button aria-label="Next spotlight" onClick={() => set((i) => (i + 1) % products.length)}>
            <ChevronRight />
          </button>
        )}
      </div>
    </aside>
  );
}
