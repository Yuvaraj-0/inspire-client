import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf } from "../Parts";
import { Cover, Copy, ItemLink, Disclosure, Feature, BackTop } from "../Primitives";
import { featuredShop, firstPick } from "../presentation";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  const pick = firstPick(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "categories"]}>
      <HeroStage shop={shop}>
        {(s) => (
          <>
            <Cover shop={s} />
            <Copy shop={s} />
          </>
        )}
      </HeroStage>
      <>
        <Shelf shop={featuredShop(shop)} />
        {pick && <Feature shop={shop} product={pick} caption={pick.category} />}
      </>
      <Categories shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.brand}
      {c.directory && <Disclosure label={c.website.labels?.menu || "Collections"}>{c.directory}</Disclosure>}
      {c.nav}
      {c.tools}
      {c.menu}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <div>
        {c.mark}
        {c.contact}
      </div>
      {c.nav}
      <hr />
      {c.legal}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.nav}
      {c.mark}
      <div>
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
        {c.photo}
        <div>{c.title}</div>
        {c.price}
        {c.rating}
      </ItemLink>
      {c.wish}
      <div className="filigree-peek">{c.quick("View details")}</div>
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      {c.heading}
      <div className="sf-toolbar">
        {c.select}
        {c.query}
        {c.sort}
      </div>
      <section>{c.results}</section>
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      {c.gallery}
      <section className="sf-buy">
        <header>
          {c.name}
          {c.price}
        </header>
        {c.description}
        {c.options}
        <div>
          {c.buy}
          {c.wish}
        </div>
        {c.specs}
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
      {c.thumbs}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      <header>{c.heading}</header>
      {c.items}
      <section className="sf-summary">
        {c.summary}
        {c.actions}
      </section>
    </>
  );
}
