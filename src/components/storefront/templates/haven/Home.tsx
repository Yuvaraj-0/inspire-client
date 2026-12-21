import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf, Story } from "../Parts";
import { Cover, Copy, ItemLink, Accordion, Feature } from "../Primitives";
import { featuredShop, firstPick } from "../presentation";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  const pick = firstPick(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "about", "featuredProducts"]}>
      <HeroStage shop={shop}>
        {(s) => (
          <>
            <Copy shop={s} />
            <div className="haven-pair">
              <Cover shop={s} />
              <Feature shop={shop} product={pick} caption={pick?.category || ""} />
            </div>
          </>
        )}
      </HeroStage>
      <Categories shop={shop} photos />
      <Story shop={shop} />
      <Shelf shop={featuredShop(shop)} slider />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.menu}
      {c.nav}
      {c.brand}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <header>{c.mark}</header>
      {c.nav}
      <section>{c.directory}</section>
      {c.contact}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <div>
        {c.mark}
        {c.legal}
      </div>
      {c.nav}
      {c.contact}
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
            {c.title}
            {c.price}
          </figcaption>
        </figure>
        {c.rating}
      </ItemLink>
      {c.wish}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <header>
        {c.heading}
        {c.tabs}
      </header>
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
      <aside className="sf-buy">
        <div className="sf-caption">
          {c.name}
          {c.wish}
        </div>
        {c.price}
        {c.options}
        {c.buy}
        {c.description && <Accordion title={c.labels?.details || "About this piece"}>{c.description}</Accordion>}
        {c.specs}
      </aside>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.photo}
      {c.controls}
      {c.extra}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <section className="haven-bag">
      {c.heading}
      {c.items}
      <div className="sf-summary">
        {c.summary}
        {c.actions}
      </div>
    </section>
  );
}
