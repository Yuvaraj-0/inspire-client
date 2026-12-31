import { featuredShop } from "../presentation";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Shelf, Categories } from "../Parts";
import { Cover, Copy, BackTop, ItemLink, FilterSheet, Feature } from "../Primitives";
import { ProductImage } from "@/pages/storefront/Theme";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts", "featuredProducts"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero sf-bleed" shop={shop}>
          {(active) => (
            <>
              <Cover shop={active} />
              <Copy shop={active} label="Collection highlights" />
            </>
          )}
        </HeroStage>
      )}
      <div className="sf-bleed">
        <Categories shop={shop} />
      </div>
      <Shelf shop={featured} slider />
      {featured.products.length > 1 && (
        <div className="ve-campaign">
          <Feature
            shop={featured}
            product={featured.products[featured.products.length - 1]}
            caption={shop.website.labels?.spotlight || "In focus"}
          />
        </div>
      )}
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-width sf-head">
      {c.menu}
      {c.brand}
      <div className="ve-track">{c.nav}</div>
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      <div className="ve-lanes">{c.nav}</div>
      {c.directory && (
        <details>
          <summary data-copy="menu">{c.website.labels?.menu || "Shop by category"}</summary>
          {c.directory}
        </details>
      )}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.mark}
      <Link data-browse-all="" to={c.root + "/products"}>{c.website.labels?.viewAll || "Shop the line"} ↗</Link>
      {c.nav}
      {c.legal}
      <BackTop />
    </>
  );
}
export function Card(c: CardProps) {
  const [color, set] = useState("");
  const selected = c.product.variants.find((v) => v.color === color);
  return (
    <>
      <ItemLink href={c.href}>
        {selected?.images[0] ? (
          <div className="sf-image">
            <ProductImage src={selected.images[0]} />
          </div>
        ) : (
          c.photo
        )}
        <header>
          {c.price}
          {c.title}
        </header>
        {c.rating}
      </ItemLink>
      {!!c.product.variants.length && (
        <div className="ve-swatches">
          {c.product.variants.map((v) => (
            <button
              key={v.color}
              aria-label={"Preview " + v.color}
              aria-pressed={color === v.color}
              onClick={() => set(color === v.color ? "" : v.color)}
            >
              <i
                style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(v.colorHex) ? v.colorHex : "var(--soft)" }}
              />
              {v.color}
            </button>
          ))}
        </div>
      )}
      {c.quick(c.product.variants.length ? "Pick size" : "Quick add", color || undefined)}
      {c.wish}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      {c.heading}
      {c.tabs}
      <div className="sf-toolbar">
        {c.query}
        <div className="sf-desktop">{c.sort}</div>
        <FilterSheet>
          {c.select}
          {c.sort}
        </FilterSheet>
      </div>
      {c.results}
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      {c.gallery}
      <section className="sf-buy">
        <header>
          <div className="sf-caption">
            {c.price}
            {c.wish}
          </div>
          {c.name}
          {c.description}
        </header>
        <div className="ve-size">
          {c.options}
          {c.buy}
        </div>
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <div className="ve-reel">
        {c.photo}
        {c.controls}
      </div>
      {c.thumbs}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <ol className="ve-ticket">
        {c.lines.map((l) => (
          <li key={l.key}>
            <article>
              {l.photo}
              {l.info}
            </article>
            {l.controls}
          </li>
        ))}
      </ol>
      <div className="ve-total">
        {c.summary}
        {c.actions}
      </div>
    </>
  );
}
