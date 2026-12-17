import { featuredShop } from "../presentation";
import { HomeSections } from "../HomeSections";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { Hero, Categories, Shelf, Story } from "../Parts";
import { ItemLink } from "../Primitives";
import { ArrowUpRight } from "lucide-react";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts", "about"]}>
      <Hero shop={shop} spot />
      <Categories shop={shop} photos />
      <Shelf shop={featured} title="Shop products" />
      <Story shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-width sf-head">
      {c.menu}
      {c.brand}
      {c.nav}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      {c.nav}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      {c.mark}
      {c.nav}
      {c.legal}
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        <div className="orbit-picture">
          {c.photo}
          <ArrowUpRight size={19} />
        </div>
        <div>
          {c.title}
          {c.price}
        </div>
        <small>{c.product.category}</small>
        {c.rating}
      </ItemLink>
      {c.wish}
      {c.quick(c.product.variants.length ? "Choose options" : "Quick add")}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      {c.heading}
      <div className="sf-toolbar">
        {c.query}
        {c.select}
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
      <section className="sf-buy">
        <div className="sf-caption">
          {c.name}
          {c.wish}
        </div>
        {c.price}
        {c.description}
        {c.options}
        {c.buy}
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.photo}
      {c.controls}
      {c.thumbs}
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <div className="orbit-basket">
        {c.items}
        <aside className="sf-summary">
          {c.summary}
          {c.actions}
        </aside>
      </div>
    </>
  );
}
