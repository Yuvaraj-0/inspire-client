import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import { featuredShop, numberOf } from "../presentation";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { useState } from "react";
import { Shelf } from "../Parts";
import {
  Disclosure,
  BackTop,
  Cover,
  Copy,
  Feature,
  Accordion,
  Facts,
  ItemLink,
  FilterSheet,
} from "../Primitives";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Boxes, Hexagon, Aperture, Layers, Component, Orbit } from "lucide-react";
import "./style.css";
function Deck({ shop, slot, set }: { shop: HomeProps; slot: number; set: (n: number) => void }) {
  const n = shop.products.length;
  if (!n) return null;
  const i = slot % n;
  return (
    <aside className="ec-deck">
      <div>
        <small>
          {shop.website.labels?.spotlight || "Spotlight"} &nbsp; {numberOf(i)} / {numberOf(n - 1)}
        </small>
        {n > 1 && (
          <span>
            <button aria-label="Previous spotlight" onClick={() => set((i + n - 1) % n)}>
              <ChevronLeft size={17} />
            </button>
            <button aria-label="Next spotlight" onClick={() => set((i + 1) % n)}>
              <ChevronRight size={17} />
            </button>
          </span>
        )}
      </div>
      <Feature key={i} shop={shop} product={shop.products[i]} caption={shop.products[i].category} />
    </aside>
  );
}
export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  const [slot, set] = useState(0);
  const choices = shop.website.homepage?.featuredCategorySections;
  const collections = choices?.length
    ? choices.map((c) => c.category).filter((category) => shop.products.some((p) => p.category === category))
    : [...new Set(shop.products.map((p) => p.category))];
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts", "featuredProducts"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero" shop={shop}>
          {(active, spotlight) => (
            <>
              <Cover shop={active} />
              <Copy shop={active} label="Collection spotlight" />
              <Deck shop={shop} slot={spotlight?.slot ?? slot} set={spotlight?.set ?? set} />
            </>
          )}
        </HeroStage>
      )}
      {!!collections.length && (
        <nav aria-label="Browse collections" className="sf-categories ec-channels">
          {collections.map((category, i) => {
            const Icon = [Boxes, Hexagon, Aperture, Layers, Component, Orbit][i % 6];
            return (
              <Link
                key={category} data-collection={category}
                to={"/s/" + shop.store.slug + "/products?category=" + encodeURIComponent(category)}
              >
                <Icon aria-hidden size={25} strokeWidth={1.4} />
                {choices?.find((c) => c.category === category)?.displayName || category}
              </Link>
            );
          })}
        </nav>
      )}
      {featured.products.length > 2 && (
        <div className="ec-duo">
          {featured.products.slice(1, 3).map((p) => (
            <Feature key={p.id} shop={featured} product={p} caption={p.category} />
          ))}
        </div>
      )}
      <Shelf shop={featured} slider title="Featured products" />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  return (
    <div className="sf-width sf-head">
      {c.menu}
      {c.brand}
      <div className="ec-links">
        <Disclosure label={c.website.labels?.menu || "Browse"}>
          {c.nav}
          {c.directory}
        </Disclosure>
      </div>
      {c.tools}
    </div>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      <small className="sf-overline">{c.website.labels?.browse || "Explore the store"}</small>
      {c.nav}
      {c.directory && <Accordion title={c.website.labels?.menu || "All categories"}>{c.directory}</Accordion>}
      {c.mark}
    </>
  );
}
export function Footer(c: Chrome) {
  return (
    <>
      <section>
        {c.mark}
        {c.legal}
      </section>
      <section>
        <small data-copy="menu" className="sf-overline">{c.website.labels?.menu || "Directory"}</small>
        {c.nav}
      </section>
      <BackTop />
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        <div className="ec-label">
          <span>{numberOf(c.index)}</span>
          {c.product.category}
        </div>
        {c.photo}
        {c.title}
        <Facts product={c.product} />
        {c.rating}
      </ItemLink>
      <div className="sf-caption">
        {c.price}
        {c.quick("Quick view")}
      </div>
      {c.wish}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      {c.heading}
      <div className="ec-catalog">
        <aside className="sf-sidebar">
          <h2>Filter products</h2>
          {c.select}
          {c.sort}
          {c.tabs}
        </aside>
        <div>
          <div className="sf-toolbar">
            {c.query}
            <FilterSheet>
              {c.select}
              {c.sort}
            </FilterSheet>
          </div>
          {c.results}
        </div>
      </div>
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
        <Facts product={c.product} />
        {c.price}
        {c.options}
        {c.buy}
        <Accordion title={c.labels?.details || "Overview"}>{c.description}</Accordion>
        {c.specs}
      </aside>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.thumbs}
      <div className="ec-stage">
        {c.photo}
        {c.controls}
      </div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <section>
        {c.lines.map((l, i) => (
          <article key={l.key} className="ec-unit">
            {l.photo}
            <div>
              <small className="sf-overline">Item {numberOf(i)}</small>
              {l.info}
            </div>
            {l.controls}
          </article>
        ))}
      </section>
      <footer className="ec-sum">
        <small className="sf-overline">{c.count} selected</small>
        {c.summary}
        {c.actions}
      </footer>
    </>
  );
}
