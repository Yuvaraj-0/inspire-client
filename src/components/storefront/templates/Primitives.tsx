import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronDown, X, ArrowUp, Search, SlidersHorizontal } from "lucide-react";
import type { HomeProps } from "./registry";
import { imageOf, money, minimum } from "./presentation";
import { ProductImage } from "@/pages/storefront/Theme";
import type { ApiProduct } from "@/services/api";

import { useDesign } from "./types";

export function Panel({
  title,
  kind,
  close,
  children,
}: {
  title: string;
  kind: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const initial = useRef(location.key);
  useEffect(() => {
    if (initial.current !== location.key) close();
  }, [location.key, close]);
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const node = ref.current!;
    node.showModal();
    node.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      className={"sf-panel sf-" + kind + "-panel"}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <div className="sf-panel-bar">
          <strong>{title}</strong>
          <button onClick={close} aria-label={"Close " + title}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function SearchPanel({ shop, close }: { shop: HomeProps; close: () => void }) {
  const [q, set] = useState("");
  const root = "/s/" + shop.store.slug + "/products";
  const matches = shop.products
    .filter((p) => (p.name + " " + p.category).toLowerCase().includes(q.toLowerCase().trim()))
    .slice(0, 6);
  return (
    <Panel title={shop.website.labels?.search || "Search products"} kind="search" close={close}>
      <label className="sf-search-input">
        <Search size={18} />
        <input
          type="search"
          placeholder={shop.website.labels?.search || "Product or collection"}
          aria-label="Product or collection"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {matches.map((p) => (
        <Link className="sf-search-hit" key={p.id} to={root + "/" + p.id}>
          <span>
            <ProductImage src={imageOf(p)} />
          </span>
          {p.name}
          <b>{money(minimum(p))}</b>
        </Link>
      ))}
      {!matches.length && <p>{shop.website.labels?.noResults || "No matching products."}</p>}
      <Link className="sf-text-link" to={root + "?search=" + encodeURIComponent(q)}>
        All results <ArrowRight size={16} />
      </Link>
    </Panel>
  );
}

export function FilterSheet({ children }: { children: ReactNode }) {
  const [open, set] = useState(false);
  return (
    <div className="sf-filter-trigger">
      <button onClick={() => set(true)}>
        <SlidersHorizontal size={17} /> Filters
      </button>
      {open && (
        <Panel kind="filter" title="Filters" close={() => set(false)}>
          {children}
          <button className="sf-button" onClick={() => set(false)}>
            Show results
          </button>
        </Panel>
      )}
    </div>
  );
}

export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  const el = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  useEffect(() => {
    if (el.current) el.current.open = false;
  }, [location.key]);
  return (
    <details
      className="sf-disclosure"
      ref={el}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary>
        {label}
        <ChevronDown size={16} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
export function BackTop() {
  return (
    <button className="sf-text-link" onClick={() => window.scrollTo({ top: 0, behavior: "instant" })}>
      Back to top <ArrowUp size={16} />
    </button>
  );
}
export function Directory({ shop, photos = false }: { shop: HomeProps; photos?: boolean }) {
  const map = new Map(shop.products.map((p) => [p.category, p]));
  if (!map.size) return null;
  return (
    <div className="sf-directory">
      {Array.from(map, ([category, item], i) => (
        <Link key={category} to={"/s/" + shop.store.slug + "/products?category=" + encodeURIComponent(category)}>
          {photos ? (
            <span>
              <ProductImage src={imageOf(item)} />
            </span>
          ) : (
            <small>{String(i + 1).padStart(2, "0")}</small>
          )}
          {category}
          <ArrowUpRight size={16} />
        </Link>
      ))}
    </div>
  );
}
export function Cover({ shop }: { shop: HomeProps }) {
  const banner = shop.website.hero;
  const item = shop.products.find(imageOf);
  return (
    <div className="sf-cover">
      <ProductImage
        src={banner?.desktopImage || banner?.mobileImage || (item && imageOf(item))}
        alt={banner?.alt}
        mobile={banner?.mobileImage}
        hero
      />
    </div>
  );
}
export function HeroText({ heading, description, dot }: { heading: string; description?: string; dot?: boolean }) {
  const { labels } = useDesign();
  const title = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const [clipped, setClipped] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const nodes = [title.current, summary.current].filter((el): el is HTMLParagraphElement => !!el);
    // Font descenders can extend a few pixels beyond the line box. Only an
    // extra line of text should expose the full-description control.
    const measure = () => setClipped(nodes.some(el => {
      const line = Number.parseFloat(getComputedStyle(el).lineHeight);
      return el.scrollHeight - el.clientHeight > (Number.isFinite(line) ? line / 2 : 4);
    }));
    measure();
    const observer = new ResizeObserver(measure);
    nodes.forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [heading, description]);
  return (
    <>
      <h1 ref={title} className="sf-hero-title">{heading}{dot && <em>.</em>}</h1>
      {(description || clipped) && (
        <div className="sf-intro">
          {description && <p ref={summary}>{description}</p>}
          {clipped && (
            <button type="button" className="sf-read-more" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              {labels?.readMore || "Read more"}
            </button>
          )}
        </div>
      )}
      {open && (
        <Panel kind="intro" title="More details" close={() => setOpen(false)}>
          <strong>{heading}</strong>
          {description && <div className="sf-full-description">{description}</div>}
        </Panel>
      )}
    </>
  );
}

export function Copy({ shop, label, children }: { shop: HomeProps; label?: string; children?: ReactNode }) {
  const { hero } = shop.website;
  label = shop.website.accents?.[shop.website.template.id]?.caption || label;
  if (!hero?.enabled) return null;
  return (
    <div className="sf-copy" style={{ textAlign: hero.textAlignment }}>
      {label && (
        <div className="sf-eyebrow">
          <span />
          {label}
        </div>
      )}
      <HeroText heading={hero.heading || (shop.products.length ? "The latest collection" : shop.store.name)}
        description={hero.subheading} />
      <Link className="sf-button" to={"/s/" + shop.store.slug + (hero.buttonLink || "/products")}>
        {hero.buttonText || "Shop all products"}
        <ArrowRight size={18} />
      </Link>
      {children}
    </div>
  );
}
export function Feature({ shop, product, caption }: { shop: HomeProps; product?: ApiProduct; caption: string }) {
  if (!product) return null;
  return (
    <Link className="sf-feature" to={"/s/" + shop.store.slug + "/products/" + product.id}>
      <span>
        <ProductImage src={imageOf(product)} />
      </span>
      <div>
        <small>{caption}</small>
        <h3>{product.name}</h3>
        <span>
          {money(minimum(product))} <ArrowUpRight size={19} />
        </span>
      </div>
    </Link>
  );
}
export function Facts({ product }: { product: ApiProduct }) {
  const colors = product.variants.length;
  const sizes = new Set(product.variants.flatMap((v) => v.sizes.map((s) => s.size))).size;
  return (
    <div className="sf-facts">
      <span>{product.category}</span>
      {colors > 0 && (
        <span>
          {colors} {colors === 1 ? "color" : "colors"}
        </span>
      )}
      {sizes > 0 && (
        <span>
          {sizes} {sizes === 1 ? "size" : "sizes"}
        </span>
      )}
    </div>
  );
}
export function Accordion({ title, children }: { title: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <details className="sf-accordion">
      <summary>
        {title}
        <ChevronDown size={15} />
      </summary>
      {children}
    </details>
  );
}
export function ItemLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link className="sf-item" to={href}>
      {children}
    </Link>
  );
}
