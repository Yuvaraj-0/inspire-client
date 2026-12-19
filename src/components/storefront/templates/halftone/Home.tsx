import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf } from "../Parts";
import { Cover, Copy, ItemLink, Feature, BackTop } from "../Primitives";
import { featuredShop, numberOf, firstPick } from "../presentation";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  const pick = firstPick(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts"]}>
      <HeroStage shop={shop}>
        {(s) => (
          <>
            <Cover shop={s} />
            <div className="comic-panels">
              <Copy shop={s} />
            </div>
          </>
        )}
      </HeroStage>
      <Categories shop={shop} photos />
      <>
        <Shelf shop={featuredShop(shop)} />
        {pick && <Feature shop={shop} product={pick} caption={pick.category} />}
      </>
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.brand}
      <div className="comic-links">
        {c.nav}
        {c.tools}
        {c.menu}
      </div>
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <article>
        {c.mark}
        {c.nav}
      </article>
      {c.directory}
      {c.legal}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <div>
        {c.mark}
        {c.contact}
      </div>
      {c.nav}
      <BackTop />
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
          <small>#{numberOf(c.index)}</small>
        </figure>
        <section>
          {c.title}
          {c.price}
          {c.rating}
        </section>
      </ItemLink>
      {c.wish}
      {c.quick("Quick look")}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <div className="comic-index">
        {c.heading}
        {c.tabs}
      </div>
      <div className="sf-toolbar">
        {c.sort}
        {c.query}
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
        <header>
          {c.name}
          {c.price}
        </header>
        <div>{c.description}</div>
        {c.options}
        {c.buy}
        {c.wish}
      </article>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <div className="comic-cover">
        {c.photo}
        <div>{c.controls}</div>
      </div>
      {c.extra}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      <section>
        {c.heading}
        {c.items}
      </section>
      <aside className="sf-summary">
        {c.summary}
        <div>{c.actions}</div>
      </aside>
    </>
  );
}
