import { featuredShop } from "../presentation";
import { HomeSections } from "../HomeSections";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { useState } from "react";
import { ProductImage } from "@/pages/storefront/Theme";
import { Hero, Shelf, Spotlight } from "../Parts";
import { Facts, BackTop, Disclosure, ItemLink, Accordion } from "../Primitives";
import { Link } from "react-router-dom";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  const [active, select] = useState("");
  const counts = new Map<string, number>();
  for (const product of shop.products) counts.set(product.category, (counts.get(product.category) ?? 0) + 1);
  const { homepage } = shop.website;
  const categories =
    homepage?.customOrder || homepage?.showCategories === false || homepage?.showFeaturedProducts === false
      ? []
      : homepage?.featuredCategorySections.length
        ? homepage.featuredCategorySections.map((c) => c.category).filter((c) => counts.has(c))
        : [...counts.keys()];
  const choice = categories.includes(active) ? active : "";
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts"]}>
      <div className={"sf-bento" + (shop.products.length && shop.website.hero?.enabled ? " has-spot" : "")}>
        <Hero shop={shop} label="Product showcase" />
        <Spotlight shop={shop} />
        {!!categories.length && (
          <nav className="sf-categories" aria-label="Show collection">
            {["", ...categories].map((category) => (
              <button data-collection={category||undefined} key={category} aria-pressed={category === choice} onClick={() => select(category)}>
                {homepage?.featuredCategorySections.find((c) => c.category === category)?.displayName ||
                  category ||
                  shop.website.labels?.allCategories || "All"}
                <small>{category ? counts.get(category) : shop.products.length}</small>
              </button>
            ))}
          </nav>
        )}
      </div>
      <Shelf
        shop={choice ? { ...shop, products: shop.products.filter((p) => p.category === choice) } : featured}
        title={choice || undefined}
      />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.menu}
      {c.brand}
      {c.directory && <Disclosure label={c.website.labels?.menu || "Explore"}>{c.directory}</Disclosure>}
      {c.nav}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      {c.nav}
      {c.directory && (
        <>
          <h3>{c.website.labels?.browse || "Browse by type"}</h3>
          {c.directory}
        </>
      )}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.mark}
      {c.nav}
      <Link to={c.root + "/products?search="}>{c.website.labels?.search || "Find a product"} ↗</Link>
      <BackTop />
      {c.legal}
    </>
  );
}
export function Card(c: CardProps) {
  const [photo, setPhoto] = useState(0);
  const photos = c.product.images;
  return (
    <>
      <ItemLink href={c.href}>
        {photos.length > 1 ? (
          <div className="sf-image">
            <ProductImage src={photos[photo % photos.length]} />
          </div>
        ) : (
          c.photo
        )}
        <div>
          {c.title}
          {c.price}
        </div>
        <Facts product={c.product} />
        {c.rating}
      </ItemLink>
      {photos.length > 1 && (
        <div className="nx-frames">
          {photos.map((url, i) => (
            <button
              key={url + i}
              aria-label={c.product.name + " image " + (i + 1)}
              aria-pressed={i === photo}
              onClick={() => setPhoto(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
      <div className="nx-tools">
        {c.quick("Explore")}
        {c.wish}
      </div>
    </>
  );
}
export function Listing(c: ListingProps) {
  const [open, toggle] = useState(true),
    [compact, density] = useState(false);
  return (
    <>
      <div className="nx-board">
        {c.heading}
        <div className="sf-toolbar">
          {c.query}
          {c.sort}
        </div>
        <div className="sf-view-switch">
          <button aria-expanded={open} onClick={() => toggle(!open)}>
            Collections
          </button>
          <button aria-pressed={compact} onClick={() => density(!compact)}>
            Dense grid
          </button>
        </div>
      </div>
      <div className={"nx-results" + (compact ? " dense" : "")}>
        {open && <aside>{c.tabs}</aside>}
        <section>{c.results}</section>
      </div>
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      {c.gallery}
      <section className="sf-buy">
        <div className="sf-caption">
          {c.name}
          {c.wish}
        </div>
        <div className="nx-data">
          <Facts product={c.product} />
          {c.specs}
          {c.description && <Accordion title={c.labels?.details || "Description"}>{c.description}</Accordion>}
        </div>
        {c.options}
        <div className="nx-buy">
          {c.price}
          {c.buy}
        </div>
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <figure>
        {c.photo}
        {c.controls}
      </figure>
      {c.extra}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <div className="nx-basket">
        <div>
          {c.lines.map((l) => (
            <article key={l.key}>
              {l.photo}
              {l.info}
              {l.controls}
            </article>
          ))}
        </div>
        <aside>
          <details>
            <summary>
              {c.labels?.summaryTitle || "Order details"} · {c.count} {c.count === 1 ? "unit" : "units"}
            </summary>
            {c.lines.map((l, i) => (
              <p key={l.key}>
                Item {i + 1} × {l.quantity}
                <span>{l.total}</span>
              </p>
            ))}
          </details>
          {c.summary}
          {c.actions}
        </aside>
      </div>
    </>
  );
}
