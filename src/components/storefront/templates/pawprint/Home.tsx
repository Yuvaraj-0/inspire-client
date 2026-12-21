import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf, Story } from "../Parts";
import { Cover, Copy, ItemLink, Accordion, BackTop } from "../Primitives";
import { featuredShop } from "../presentation";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts", "about"]}>
      <HeroStage shop={shop}>
        {(s) => (
          <>
            <Cover shop={s} />
            <div className="paw-sign">
              <Copy shop={s} />
            </div>
          </>
        )}
      </HeroStage>
      <Categories shop={shop} photos />
      <Shelf shop={featuredShop(shop)} slider />
      <Story shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.brand}
      {c.nav}
      {c.tools}
      {c.menu}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <header>{c.mark}</header>
      <main>
        {c.nav}
        {c.directory}
      </main>
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <header>
        {c.mark}
        <BackTop />
      </header>
      <div>
        {c.nav}
        {c.legal}
      </div>
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <article className="paw-product">
      <ItemLink href={c.href}>
        {c.photo}
        {c.title}
        {c.rating}
        {c.price}
      </ItemLink>
      {c.wish}
      {c.quick(c.product.variants.length ? "Choose options" : "Quick add")}
    </article>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <section className="paw-tabs">
        {c.heading}
        {c.tabs}
      </section>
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
      <div className="sf-buy">
        <div className="paw-panel">
          {c.name}
          <div className="sf-caption">
            {c.price}
            {c.wish}
          </div>
          {c.options}
          {c.buy}
        </div>
        {c.description && <Accordion title={c.labels?.details || "Product information"}>{c.description}</Accordion>}
        {c.specs}
      </div>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <div className="paw-view">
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
      <div className="paw-tabs">{c.heading}</div>
      <div className="studio-cart">
        {c.items}
        <div className="sf-summary paw-panel">
          {c.summary}
          {c.actions}
        </div>
      </div>
    </>
  );
}
