import { featuredShop } from "../presentation";
import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { Story, Shelf, Categories } from "../Parts";
import { Copy, Cover, BackTop, Accordion, ItemLink, Disclosure } from "../Primitives";
import { Sprout, Leaf } from "lucide-react";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  const about = shop.website.about;
  return (
    <HomeSections shop={shop} slots={["hero", "about", "categories", "featuredProducts", "about"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero sf-bleed" shop={shop}>
          {(active) => (
            <>
              <Cover shop={active} />
              <Copy shop={active} label="From our store" />
            </>
          )}
        </HeroStage>
      )}
      <Story shop={shop} />
      {!!shop.products.length && (
        <section className="te-index">
          <Sprout size={44} strokeWidth={1} aria-hidden />
          <h2 data-copy="browse">{shop.website.labels?.browse || "Browse the collections"}</h2>
          <Categories shop={shop} photos />
        </section>
      )}
      <Shelf shop={featured} />
      {about?.enabled && about.mission && (
        <section className="te-mission">
          <small className="sf-overline">{shop.website.labels?.missionTitle || "Our mission"}</small>
          <p>{about.mission}</p>
        </section>
      )}
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-width sf-head">
      {c.menu}
      {c.brand}
      {c.nav}
      {c.directory && <Disclosure label={c.website.labels?.menu || "Collections"}>{c.directory}</Disclosure>}
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      {c.website.about?.enabled && c.website.about.description && <p>{c.website.about.description}</p>}
      {c.nav}
      {c.directory && <Accordion title={c.website.labels?.menu || "Collection index"}>{c.directory}</Accordion>}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <section>
        {c.mark}
        {c.website.about?.enabled && (
          <Accordion title={c.website.about.heading || c.website.labels?.storyTitle || "Our story"}>
            {c.website.about.brandStory || c.website.about.description}
          </Accordion>
        )}
        {c.contact}
      </section>
      <div>
        {c.nav}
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
        <article>
          <small>{c.product.category}</small>
          {c.title}
          {c.price}
          {c.product.description && <p className="te-copy">{c.product.description}</p>}
          {c.rating}
        </article>
      </ItemLink>
      {c.wish}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      <div className="te-index">
        <Categories shop={c.shop} photos />
      </div>
      {c.heading}
      <div className="sf-toolbar">
        {c.select}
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
      <section className="sf-buy te-start">
        <span className="sf-overline">{c.product.category}</span>
        {c.name}
        {c.description}
      </section>
      {c.gallery}
      <div className="sf-buy te-end">
        <div className="sf-caption">
          {c.price}
          {c.wish}
        </div>
        {c.options}
        {c.buy}
        {c.specs}
      </div>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.photo}
      <div className="te-frames">
        {c.controls}
        {c.thumbs}
      </div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <section className="te-paper">
      <Leaf aria-hidden size={36} strokeWidth={1} />
      {c.heading}
      <ul>
        {c.lines.map((l) => (
          <li key={l.key}>
            {l.photo}
            {l.info}
            {l.controls}
          </li>
        ))}
      </ul>
      {c.summary}
      {c.actions}
    </section>
  );
}
