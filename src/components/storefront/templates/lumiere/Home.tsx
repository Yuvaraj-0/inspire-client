import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { featuredShop, numberOf } from "../presentation";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { Story, Shelf, Categories } from "../Parts";
import { Cover, Copy, ItemLink, BackTop, Feature, Directory, Disclosure } from "../Primitives";
import { Link } from "react-router-dom";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "about", "categories", "featuredProducts"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero sf-bleed" shop={shop}>
          {(active) => (
            <>
              <Cover shop={active} />
              <Copy shop={active} label="In the frame">
                {shop.website.homepage?.showFeaturedProducts !== false && featured.products.length > 1 && (
                  <a href="#collection" className="lu-down">
                    Scroll ↓
                  </a>
                )}
              </Copy>
            </>
          )}
        </HeroStage>
      )}
      <div id="collection">
        {featured.products.length > 1 &&
          featured.products.slice(0, 2).map((p, i) => (
            <section key={p.id} id={"scene-" + i} className="lu-scene sf-bleed">
              <a
                className="lu-chapter-link"
                href={
                  i === 0
                    ? "#scene-1"
                    : shop.website.homepage?.showCategories !== false
                      ? "#chapter-index"
                      : "#collection"
                }
              >
                {i === 0 ? "Next chapter ↓" : "All chapters ↓"}
              </a>
              <Feature shop={featured} product={p} caption={(shop.website.labels?.spotlight || "Chapter") + " " + numberOf(i) + " / " + p.category} />
            </section>
          ))}
      </div>
      <Story shop={shop} />
      {!!shop.products.length && (
        <div className="lu-chapters" id="chapter-index">
          <h2 data-copy="browse">{shop.website.labels?.browse || "Chapters"}</h2>
          {shop.website.homepage?.featuredCategorySections.length ? (
            <Categories shop={shop} photos />
          ) : (
            <Directory shop={shop} />
          )}
        </div>
      )}
      <Shelf shop={featured} title="The collection" />
    </HomeSections>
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
            <summary data-copy="menu">{c.website.labels?.menu || "Collections"}</summary>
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
