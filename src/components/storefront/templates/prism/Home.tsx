import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Shelf, Story, Categories } from "../Parts";
import { Disclosure, ItemLink, Cover, Copy, Feature, Accordion, BackTop } from "../Primitives";
import { ProductImage } from "@/pages/storefront/Theme";
import { featuredShop, imageOf, numberOf } from "../presentation";
import "./style.css";
function Lookbook({ shop }: { shop: HomeProps }) {
  const [page, set] = useState(0);
  const p = shop.products[page % Math.max(shop.products.length, 1)];
  if (shop.products.length < 2) return null;
  return (
    <section className="pr-book">
      <div>
        <em>{shop.website.labels?.spotlight || "The lookbook"}</em>
        <p>
          Look {numberOf(page)} / {numberOf(shop.products.length - 1)}
        </p>
        <button onClick={() => set((i) => (i + 1) % shop.products.length)}>Next look →</button>
      </div>
      <Feature key={p.id} product={p} shop={shop} caption={p.category} />
    </section>
  );
}
export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  const inset = shop.products[0];
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "categories", "featuredProducts", "about"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero" shop={shop}>
          {(active) => (
            <>
              <Cover shop={active} />
              <div className="pr-title">
                {!active.website.accents?.prism?.caption && <small className="sf-overline">The collection issue</small>}
                <Copy shop={active} />
                {inset && (
                  <Link className="pr-inset" to={"/s/" + shop.store.slug + "/products/" + inset.id}>
                    <span className="sf-inset">
                      <ProductImage src={imageOf(inset)} />
                    </span>
                    {shop.website.labels?.featureLink || "View the piece"} ↗
                  </Link>
                )}
              </div>
            </>
          )}
        </HeroStage>
      )}
      <Lookbook shop={featured} />
      <Categories shop={shop} />
      <Shelf shop={featured} />
      <Story shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-width sf-head">
      {c.menu}
      <div className="pr-contents">
        <Disclosure label={c.website.labels?.menu || "Contents"}>
          {c.nav}
          {c.directory}
        </Disclosure>
      </div>
      {c.brand}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      <div className="pr-mobile">
        {c.nav}
        {c.directory}
      </div>
      {c.legal}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.nav}
      {c.mark}
      <div className="pr-end">
        {c.legal}
        <BackTop />
      </div>
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        <figure>
          {c.photo}
          <figcaption>
            <i>{numberOf(c.index)}.</i>
            <div>
              {c.title}
              {c.rating}
            </div>
            {c.price}
          </figcaption>
        </figure>
      </ItemLink>
      {c.wish}
      {c.quick(c.product.variants.length ? "Choose size" : "View piece")}
    </>
  );
}
export function Listing(c: ListingProps) {
  const [compact, set] = useState(false);
  return (
    <>
      <div className="pr-index">
        {c.heading}
        {c.tabs}
      </div>
      <div className="sf-toolbar">
        {c.query}
        {c.sort}
      </div>
      <div className="sf-view-switch">
        <button aria-pressed={!compact} onClick={() => set(false)}>
          Editorial
        </button>
        <button aria-pressed={compact} onClick={() => set(true)}>
          Compact
        </button>
      </div>
      <div className={compact ? "pr-compact" : undefined}>{c.results}</div>
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      {c.gallery}
      <section className="sf-buy">
        <small className="sf-overline">{c.product.category}</small>
        {c.name}
        <div className="sf-caption">
          {c.price}
          {c.wish}
        </div>
        {c.options}
        {c.buy}
        <Accordion title={c.labels?.details || "About this piece"}>{c.description}</Accordion>
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <figure>
        {c.photo}
        <figcaption>{c.controls}</figcaption>
      </figure>
      {c.extra}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      <div className="pr-index">
        {c.heading}
        <em>{c.count} in the bag</em>
      </div>
      <section className="pr-looks">
        {c.lines.map((l, i) => (
          <figure key={l.key}>
            {l.photo}
            <figcaption>
              <i>Look {numberOf(i)}</i>
              {l.info}
              {l.controls}
            </figcaption>
          </figure>
        ))}
      </section>
      <section className="pr-payment">
        {c.summary}
        {c.actions}
      </section>
    </>
  );
}
