import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf, Spotlight } from "../Parts";
import { Cover, Copy, ItemLink } from "../Primitives";
import { featuredShop, spotlight } from "../presentation";
import { Swatches } from "../Swatches";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  const highlights = spotlight(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts"]}>
      <HeroStage shop={shop}>
        {(s) => (
          <>
            <div className="vista-stage">
              <Cover shop={s} />
              <Copy shop={s} />
            </div>
            <Spotlight shop={highlights} />
          </>
        )}
      </HeroStage>
      <Categories shop={shop} photos />
      <Shelf shop={featuredShop(shop)} slider />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.menu}
      {c.nav}
      <div className="vista-logo">{c.brand}</div>
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <header>
        {c.mark}
        {c.tools}
      </header>
      {c.nav}
      <aside>{c.directory}</aside>
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <div>
        {c.brand}
        {c.nav}
      </div>
      <aside>
        {c.contact}
        {c.legal}
      </aside>
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        {c.photo}
        <div>
          <div>
            {c.title}
            {c.rating}
          </div>
          {c.price}
        </div>
      </ItemLink>
      {c.wish}
      <Swatches {...c} />
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <div className="vista-index">
        <section>
          {c.heading}
          <div className="sf-toolbar">
            {c.query}
            {c.select}
            {c.sort}
          </div>
        </section>
        {c.results}
      </div>
    </>
  );
}
export function Detail(c: DetailProps) {
  return (
    <div className="sf-product">
      <div className="vista-view">
        {c.gallery}
        {c.specs}
      </div>
      <aside className="sf-buy">
        <header>
          {c.name}
          {c.wish}
        </header>
        {c.price}
        <section>
          {c.options}
          {c.buy}
        </section>
        {c.description}
      </aside>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.photo}
      <div className="vista-strip">
        {c.controls}
        {c.thumbs}
      </div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      <header>{c.heading}</header>
      <section className="studio-cart">
        {c.items}
        <footer className="sf-summary">
          {c.summary}
          {c.actions}
        </footer>
      </section>
    </>
  );
}
