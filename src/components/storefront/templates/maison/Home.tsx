import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { useState } from "react";
import { featuredShop, numberOf } from "../presentation";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { Story, Shelf, Categories } from "../Parts";
import { Disclosure, Copy, Cover, BackTop, ItemLink, Accordion, FilterSheet } from "../Primitives";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "about"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero" shop={shop}>
          {(active) => (
            <>
              <Copy shop={active} />
              <Cover shop={active} />
            </>
          )}
        </HeroStage>
      )}
      <div
        className={
          shop.website.homepage?.customOrder || shop.website.homepage?.showCategories === false
            ? undefined
            : "sf-index"
        }
      >
        {!shop.website.homepage?.customOrder && shop.website.homepage?.showCategories !== false && (
          <Categories shop={shop} />
        )}
        <Shelf shop={featured} />
      </div>
      <Story shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-width sf-head">
      {c.menu}
      {c.directory && <Disclosure label={c.website.labels?.menu || "Index"}>{c.directory}</Disclosure>}
      {c.brand}
      {c.nav}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <div className="sf-menu-photo">
        <Cover shop={c} />
      </div>
      {c.mark}
      <Accordion title={c.website.labels?.menu || "Collection index"}>{c.directory}</Accordion>
      {c.nav}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.mark}
      <div>{c.nav}</div>
      <div>
        {c.contact}
        <BackTop />
      </div>
      {c.legal}
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        <div className="ma-number">
          <small>Plate {numberOf(c.index)}</small>
          <span>{c.product.category}</span>
        </div>
        {c.photo}
        <div className="ma-meta">
          {c.title}
          {c.price}
          {c.rating}
        </div>
      </ItemLink>
      {c.wish}
    </>
  );
}
export function Listing(c: ListingProps) {
  const [list, set] = useState(false);
  return (
    <>
      {c.heading}
      <div className={"ma-index" + (list ? " ma-list" : "")}>
        <aside className="sf-sidebar">
          <h2 data-copy="browse">{c.shop.website.labels?.browse || "Collection index"}</h2>
          {c.tabs}
          {c.sort}
        </aside>
        <section>
          <div className="sf-toolbar">
            {c.query}
            <div className="sf-view-switch">
              <button aria-pressed={!list} onClick={() => set(false)}>
                Grid
              </button>
              <button aria-pressed={list} onClick={() => set(true)}>
                List
              </button>
            </div>
            <FilterSheet>
              {c.select}
              {c.sort}
            </FilterSheet>
          </div>
          {c.results}
        </section>
      </div>
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      {c.gallery}
      <section className="sf-buy">
        <div>
          <small className="sf-overline">{c.product.category}</small>
          {c.name}
          <div className="sf-caption">
            {c.price}
            {c.wish}
          </div>
          {c.description && <Accordion title={c.labels?.details || "Product information"}>{c.description}</Accordion>}
          {c.specs}
        </div>
        <div className="ma-order">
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
      {c.photo}
      <div className="ma-strip">
        {c.thumbs}
        {c.controls}
      </div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <div className="ma-account">
        <table>
          <thead>
            <tr>
              <th scope="col">View</th>
              <th scope="col">Selection</th>
              <th scope="col">Quantity</th>
            </tr>
          </thead>
          <tbody>
            {c.lines.map((l) => (
              <tr key={l.key}>
                <td>{l.photo}</td>
                <td>{l.info}</td>
                <td>{l.controls}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <aside className="sf-summary">
          <small className="sf-overline">{c.labels?.summaryTitle || "Order summary"}</small>
          {c.summary}
          {c.actions}
        </aside>
      </div>
    </>
  );
}
