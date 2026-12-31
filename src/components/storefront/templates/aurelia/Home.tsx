import { featuredShop } from "../presentation";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { Link } from "react-router-dom";
import { Diamond } from "lucide-react";
import { Shelf, Story } from "../Parts";
import { Copy, Cover, Feature, Disclosure, ItemLink, Accordion } from "../Primitives";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "featuredProducts", "about", "contact"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero" shop={shop}>
          {(active) => (
            <>
              <Cover shop={active} />
              <Copy shop={active} label="The collection" />
            </>
          )}
        </HeroStage>
      )}
      <Shelf shop={featured} />
      {featured.products.length > 1 && (
        <Feature shop={featured} product={featured.products[2] || featured.products[0]} caption={shop.website.labels?.spotlight || "In detail"} />
      )}
      <Story shop={shop} />
      {shop.website.contact?.enabled &&
        (shop.website.contact.phone ||
          shop.website.contact.email ||
          shop.website.contact.address ||
          shop.website.contact.mapLink) && (
          <section className="au-concierge" data-home-contact="">
            <Diamond strokeWidth={1} aria-hidden />
            <h2 data-copy="care">{shop.website.labels?.care || "Personal assistance"}</h2>
            <Link data-invitation="" to={"/s/" + shop.store.slug + "/contact"}>{shop.website.labels?.contactHeading || "Contact the boutique"} ↗</Link>
          </section>
        )}
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <>
      <div className="sf-head sf-width">
        {c.menu}
        <div className="sf-desktop">{c.contact}</div>
        {c.brand}
        {c.tools}
      </div>
      <div className="sf-nav-belt">
        {c.nav}
        {c.directory && <Disclosure label={c.website.labels?.menu || "Collections"}>{c.directory}</Disclosure>}
      </div>
    </>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      <div className="sf-menu-photo">
        <Cover shop={c} />
      </div>
      {c.nav}
      <Accordion title={c.website.labels?.menu || "Collections"}>{c.directory}</Accordion>
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.mark}
      <div className="au-footer">
        {c.nav}
        {c.contact}
        {c.legal}
      </div>
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        {c.photo}
        <header className="au-title">
          <small>{c.product.category}</small>
          {c.title}
          {c.price}
          {c.rating}
        </header>
      </ItemLink>
      {c.wish}
      {c.quick("View details")}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <div className="au-intro">
        {c.heading}
        {c.tabs}
      </div>
      <div className="sf-toolbar">
        {c.query}
        {c.sort}
      </div>
      {c.results}
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      {c.gallery}
      <article className="sf-buy">
        <div className="au-title">
          {c.name}
          {c.price}
        </div>
        {c.options}
        {c.buy}
        {c.description && <Accordion title={c.labels?.details || "About this piece"}>{c.description}</Accordion>}
        {c.specs}
        {c.wish}
      </article>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.thumbs}
      <figure>
        {c.photo}
        {c.controls}
      </figure>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <div className="au-order">
        {c.lines.map((l) => (
          <article key={l.key}>
            {l.photo}
            {l.info}
            {l.controls}
          </article>
        ))}
      </div>
      <aside className="sf-summary">
        <small className="sf-overline">{c.labels?.summaryTitle || "Order summary"}</small>
        {c.summary}
        {c.actions}
      </aside>
    </>
  );
}
