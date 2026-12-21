import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { Categories, Shelf, Story } from "../Parts";
import { Cover, Copy, ItemLink, FilterSheet, Disclosure } from "../Primitives";
import { featuredShop, numberOf, spotlight } from "../presentation";
import "../studio.css";
import "./style.css";

export default function Home(shop: HomeProps) {
  return (
    <HomeSections shop={shop} slots={["hero", "featuredProducts", "categories", "about"]}>
      <HeroStage shop={spotlight(shop)}>
        {(s) => (
          <>
            <Cover shop={s} />
            <Copy shop={s} />
          </>
        )}
      </HeroStage>
      <Shelf shop={featuredShop(shop)} slider />
      <Categories shop={shop} photos />
      <Story shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-head sf-width">
      {c.menu}
      {c.brand}
      {c.nav}
      {c.directory && <Disclosure label={c.website.labels?.menu || "Browse"}>{c.directory}</Disclosure>}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      <section>{c.nav}</section>
      {c.directory}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.brand}
      <section>
        {c.nav}
        {c.legal}
      </section>
      {c.contact}
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        {c.photo}
        <small>
          {numberOf(c.index)} / {c.product.category}
        </small>
        {c.title}
        {c.rating}
        {c.price}
      </ItemLink>
      {c.wish}
      {c.quick(c.product.variants.length ? "Select options" : "Quick add")}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      {c.heading}
      <div className="relay-controls">
        <div className="sf-toolbar">
          {c.query}
          <div className="relay-wide">
            {c.select}
            {c.sort}
          </div>
          <FilterSheet>
            {c.select}
            {c.sort}
          </FilterSheet>
        </div>
        {c.tabs}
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
        <small>{c.product.category}</small>
        {c.name}
        <div className="relay-box">
          <div className="sf-caption">
            {c.price}
            {c.wish}
          </div>
          {c.options}
          {c.buy}
        </div>
        {c.specs}
        {c.description}
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      <div className="relay-display">
        {c.thumbs}
        {c.photo}
      </div>
      {c.controls}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <div className="studio-cart">
        <section>{c.items}</section>
        <aside className="sf-summary">
          <strong>{c.labels?.summaryTitle || "Summary"} · {c.count}</strong>
          {c.summary}
          {c.actions}
        </aside>
      </div>
    </>
  );
}
