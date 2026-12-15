import { numberOf } from "../presentation";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { Story, Shelf } from "../Parts";
import { Cover, Copy, ItemLink, BackTop, Feature, Directory, Disclosure } from "../Primitives";
import { Link } from "react-router-dom";
import "./style.css";

export default function Home(shop: HomeProps) {
  return (
    <>
      {shop.website.hero?.enabled && (
        <section className="sf-hero sf-bleed">
          <Cover shop={shop} />
          <Copy shop={shop} label="In the frame">
            <a href="#collection" className="lu-down">
              Scroll ↓
            </a>
          </Copy>
        </section>
      )}
      <div id="collection">
        {shop.products.length > 1 &&
          shop.products.slice(0, 2).map((p, i) => (
            <section key={p.id} id={"scene-" + i} className="lu-scene sf-bleed">
              <a className="lu-chapter-link" href={i === 0 ? "#scene-1" : "#chapter-index"}>
                {i === 0 ? "Next chapter ↓" : "All chapters ↓"}
              </a>
              <Feature shop={shop} product={p} caption={"Chapter " + numberOf(i) + " / " + p.category} />
            </section>
          ))}
      </div>
      <Story shop={shop} />
      {!!shop.products.length && (
        <div className="lu-chapters" id="chapter-index">
          <h2>Chapters</h2>
          <Directory shop={shop} />
        </div>
      )}
      <Shelf shop={shop} title="The collection" />
    </>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.menu}
      {c.brand}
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
      <section>
        {c.mark}
        {c.nav}
        {c.directory && (
          <details>
            <summary>Collections</summary>
            {c.directory}
          </details>
        )}
      </section>
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.mark}
      <div className="lu-end">
        {c.nav}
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
        <figure>
          {c.photo}
          <figcaption>
            <small>
              {numberOf(c.index)} / {c.product.category}
            </small>
            {c.title}
            {c.price}
            {c.rating}
          </figcaption>
        </figure>
      </ItemLink>
      {c.wish}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <div className="lu-catalog">
        {c.heading}
        <div className="sf-toolbar">
          {c.query}
          <Disclosure label="Refine">
            {c.select}
            {c.sort}
          </Disclosure>
        </div>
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
        <div className="sf-caption">
          <small className="sf-overline">{c.product.category}</small>
          {c.wish}
        </div>
        {c.name}
        <details open className="lu-purchase">
          <summary>Purchase options</summary>
          {c.description}
          {c.options}
          <div className="lu-end">
            {c.price}
            {c.buy}
          </div>
        </details>
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.photo}
      <div className="lu-transport">{c.controls}</div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <div className="lu-reel">
        {c.lines.map((l) => (
          <figure key={l.key}>
            {l.photo}
            <figcaption>
              {l.info}
              {l.controls}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="lu-end">
        {c.summary}
        {c.actions}
      </div>
    </>
  );
}
