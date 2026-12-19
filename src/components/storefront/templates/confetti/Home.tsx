import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf, Story } from "../Parts";
import { Cover, Copy, ItemLink } from "../Primitives";
import { featuredShop } from "../presentation";
import { Swatches } from "../Swatches";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "about", "categories"]}>
      <HeroStage shop={shop}>
        {(s) => (
          <>
            <Copy shop={s} />
            {!s.products.length || s.website.hero?.desktopImage || s.website.hero?.mobileImage ? (
              <Cover shop={s} />
            ) : (
              <div className="sf-cover" hidden />
            )}
          </>
        )}
      </HeroStage>
      <Shelf shop={featuredShop(shop)} />
      <Story shop={shop} />
      <Categories shop={shop} />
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
      {c.nav}
      <footer>
        {c.mark}
        {c.legal}
      </footer>
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <section>
        {c.brand}
        {c.contact}
      </section>
      {c.legal}
      {c.nav}
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        {c.photo}
        <header>
          {c.title}
          {c.price}
        </header>
      </ItemLink>
      {c.wish}
      {c.rating}
      <Swatches {...c} />
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <div className="confetti-shop">
        {c.heading}
        {c.query}
      </div>
      {c.tabs}
      <div className="sf-toolbar">{c.sort}</div>
      {c.results}
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      <div>{c.gallery}</div>
      <div className="sf-buy">
        {c.name}
        {c.price}
        {c.description}
        <section className="confetti-tray">
          {c.options}
          {c.buy}
          {c.wish}
        </section>
      </div>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <section>{c.photo}</section>
      <div className="confetti-strip">
        {c.thumbs}
        {c.controls}
      </div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <article className="confetti-ticket">
      {c.heading}
      <hr />
      {c.items}
      <footer className="sf-summary">
        {c.summary}
        {c.actions}
      </footer>
    </article>
  );
}
