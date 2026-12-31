import { previewRow } from "@/lib/previewRows";
import { Children, Fragment, useState, useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { HomeSection } from "@/services/api";
import { ProductImage } from "@/pages/storefront/Theme";
import { Categories, Story } from "./Parts";
import { useRotation } from "./useRotation";
import { imageOf, money, minimum, numberOf } from "./presentation";
import type { HomeProps } from "./registry";
import { useDesign } from "./types";

function Arrivals({ shop }: { shop: HomeProps }) {
  const { preview } = useDesign();
  const home = shop.website.homepage;
  const items = shop.products.slice(0, 10);
  const [scrollable, setScrollable] = useState(false);
  const { ref, toggle, pause } = useRotation<HTMLElement>(
    scrollable && !preview && home?.autoplay !== false,
    () => move(1),
    home?.slideSeconds,
  );
  useEffect(() => {
    const rail = ref.current?.querySelector(".sf-film");
    if (!rail) return;
    const measure = () => setScrollable(rail.scrollWidth > rail.clientWidth + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [ref, items.length]);
  function move(dir: number) {
    const rail = ref.current?.querySelector<HTMLElement>(".sf-film");
    if (!rail) return;
    const width =
      rail.children[1].getBoundingClientRect().left - rail.children[0].getBoundingClientRect().left;
    const end = rail.scrollWidth - rail.clientWidth;
    const wrap = dir === 1 ? rail.scrollLeft >= end - 1 : rail.scrollLeft < 1;
    rail.scrollTo({
      left: wrap ? (dir === 1 ? 0 : end) : rail.scrollLeft + dir * width,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  if (items.length < 2) return null;
  return (
    <section className="sf-arrivals sf-section" ref={ref} aria-label="New arrivals">
      <div className="sf-row">
        <h2>{shop.website.labels?.arrivals || "New arrivals"}</h2>
        {scrollable && (
          <div className="sf-reel-nav">
            <button
              aria-label="Previous arrivals"
              onClick={() => {
                pause(true);
                move(-1);
              }}
            >
              <ChevronLeft size={18} />
            </button>
            {toggle("arrivals")}
            <button
              aria-label="Next arrivals"
              onClick={() => {
                pause(true);
                move(1);
              }}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
      <div className="sf-film" onTouchStart={() => pause(true)}>
        {items.map((p, i) => (
          <Link key={p.id} to={"/s/" + shop.store.slug + "/products/" + p.id}>
            <div>
              <ProductImage src={imageOf(p)} />
              <span>{numberOf(i)}</span>
            </div>
            <small>{p.category}</small>
            <strong>{p.name}</strong>
            <span>{money(minimum(p))}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Campaigns({ shop }: { shop: HomeProps }) {
  const {preview} = useDesign();
  const banners = shop.website.homepage?.promotionalBanners.filter(
    (b) => b.image || b.heading || b.description,
  );
  if (!banners?.length) return null;
  return (
    <section className="sf-editions" aria-label="Store features">
      {banners.map((b, i) => (
        <Link key={preview ? previewRow(b) : i} data-promotion={preview ? previewRow(b) : undefined} to={"/s/" + shop.store.slug + (b.buttonLink || "/products")}>
          {b.image && <ProductImage alt={b.alt} src={b.image} />}
          <div>
            {b.heading && <h2>{b.heading}</h2>}
            {b.description && <p>{b.description}</p>}
            <span>
              {b.buttonText || "Explore collection"} <ArrowUpRight size={17} />
            </span>
          </div>
        </Link>
      ))}
    </section>
  );
}

function Assistance({ shop }: { shop: HomeProps }) {
  const contact = shop.website.contact;
  if (
    !contact?.enabled ||
    !(contact.phone || contact.address || contact.email || contact.mapLink || contact.workingHours)
  )
    return null;
  return (
    <Link className="sf-assist" to={"/s/" + shop.store.slug + "/contact"}>
      <div>
        <small>{shop.website.labels?.care || "Customer care"}</small>
        <h2>{shop.website.labels?.contactHeading || "Get in touch"}</h2>
      </div>
      <span>
        {contact.workingHours}
        <ArrowUpRight strokeWidth={1.25} size={38} />
      </span>
    </Link>
  );
}

// Keep a template's own sequence (including interleaved features) unless its seller reorders sections.
export function HomeSections({
  shop,
  slots,
  children,
}: {
  shop: HomeProps;
  slots: HomeSection[];
  children: ReactNode;
}) {
  const { website, products } = shop;
  const home = website.homepage;
  const id = website.template.id;
  const entries: { key: HomeSection; node: ReactNode }[] = [];
  Children.forEach(children, (node, i) => entries.push({ key: slots[i], node }));
  if (
    !slots.includes("categories") &&
    (!["nexus", "maison"].includes(id) || home?.customOrder || home?.showFeaturedProducts === false)
  )
    entries.splice(1, 0, { key: "categories", node: <Categories shop={shop} photos /> });
  if (!slots.includes("about")) entries.push({ key: "about", node: <Story shop={shop} /> });
  entries.push({ key: "promotionalBanners", node: <Campaigns shop={shop} /> });
  entries.push({ key: "newArrivals", node: <Arrivals shop={shop} /> });
  if (!slots.includes("contact")) entries.push({ key: "contact", node: <Assistance shop={shop} /> });
  if (home?.customOrder)
    entries.sort((a, b) => home.sectionOrder.indexOf(a.key) - home.sectionOrder.indexOf(b.key));
  const visible: Record<HomeSection, boolean | undefined> = {
    hero: true,
    categories: home?.showCategories,
    featuredProducts: home?.showFeaturedProducts,
    newArrivals: home?.showNewArrivals,
    promotionalBanners: home?.showPromotionalBanners,
    about: home?.showAboutSection,
    contact: home?.showContactSection,
  };
  const rated =
    website.features?.premiumTools &&
    id !== "bloom" &&
    products
      .filter((p) => website.ratings?.[p.id]?.count)
      .sort((a, b) => website.ratings![b.id].average - website.ratings![a.id].average)
      .slice(0, 3);
  return (
    <>
      {entries.map(({ key, node }, i) => {
        if (visible[key] === false) return null;
        const accent = website.accents?.[id];
        const benefits = key === "hero" && website.hero?.enabled && accent?.benefits;
        const content = (
          <>
            {node}
            {benefits && benefits.some(Boolean) && (
              <ul className="sf-promises">
                {benefits.map((benefit, index) => benefit && (
                  <li key={index} data-benefit={index}>{benefit}</li>
                ))}
              </ul>
            )}
          </>
        );
        return <Fragment key={key + i}>{content}</Fragment>;
      })}
      {rated && rated.length > 0 && (
        <section className="sf-rated sf-section">
          <h2>{website.labels?.favourites || "Customer favourites"}</h2>
          {rated.map((p) => (
            <Link key={p.id} to={"/s/" + shop.store.slug + "/products/" + p.id}>
              {p.name}
              <span>
                ★ {website.ratings![p.id].average.toFixed(1)} ({website.ratings![p.id].count})
              </span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
