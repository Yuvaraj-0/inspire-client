import { HomeSections } from "../HomeSections";
import { HeroStage } from "../Motion";
import type { HomeProps } from "../registry";
import type { Chrome, CardProps, ListingProps, DetailProps, GalleryProps, CartProps } from "../types";
import { useDesign } from "../types";
import { Flower2, House, ShoppingBag } from "lucide-react";
import { Story, Shelf, Categories } from "../Parts";
import { Copy, Cover, Disclosure, ItemLink, Accordion } from "../Primitives";
import { ProductImage } from "@/pages/storefront/Theme";
import { Link } from "react-router-dom";
import { featuredShop, imageOf } from "../presentation";
import "./style.css";

export default function Home(shop: HomeProps) {
  const featured = featuredShop(shop);
  const inset = shop.products.find(imageOf),
    rated = shop.products.filter((p) => shop.website.ratings?.[p.id]?.count).slice(0, 3);
  return (
    <HomeSections shop={shop} slots={["hero", "categories", "featuredProducts", "featuredProducts", "about"]}>
      {shop.website.hero?.enabled && (
        <HeroStage className="sf-hero" shop={shop}>
          {(active) => (
            <>
              <Copy shop={active} label="Discover the collection" />
              <Cover shop={active} />
              {inset && (
                <Link
                  className="sf-inset"
                  aria-label="Discover featured product"
                  to={"/s/" + shop.store.slug + "/products/" + inset.id}
                >
                  <ProductImage src={imageOf(inset)} />
                </Link>
              )}
              <Flower2 className="sf-petal" strokeWidth={1} aria-hidden />
            </>
          )}
        </HeroStage>
      )}
      <Categories shop={shop} photos />
      <Shelf shop={featured} slider />
      {!!rated.length && (
        <section className="bl-love">
          <h2>{shop.website.labels?.favourites || "Customer favourites"}</h2>
          {rated.map((p) => {
            const rating = shop.website.ratings![p.id];
            return (
              <Link key={p.id} to={"/s/" + shop.store.slug + "/products/" + p.id}>
                {p.name}
                <strong>
                  ★ {rating.average.toFixed(1)} ({rating.count})
                </strong>
              </Link>
            );
          })}
        </section>
      )}
      <Story shop={shop} />
    </HomeSections>
  );
}
export function Header(c: Chrome) {
  const { preview } = useDesign();
  return (
    <>
      <div className="sf-head sf-width">
        {c.menu}
        {c.brand}
        {c.nav}
        {c.directory && <Disclosure label={c.website.labels?.menu || "Collections"}>{c.directory}</Disclosure>}
        {c.tools}
      </div>
      {!preview && (
        <nav aria-label="Shopping shortcuts" className="bl-dock">
          <Link to={c.root}>
            <House size={18} />
            {c.website.labels?.home || "Home"}
          </Link>
          <Link to={c.root + "/products"}>
            <Flower2 size={18} />
            {c.website.labels?.products || "Browse"}
          </Link>
          <Link to={c.root + "/cart"}>
            <ShoppingBag size={18} />
            {c.website.labels?.cartLink || "Bag"}
          </Link>
        </nav>
      )}
    </>
  );
}
export function Mobile(c: Chrome) {
  return (
    <>
      {c.mark}
      {c.directory}
      {c.nav}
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
      {c.legal}
    </>
  );
}
export function Card(c: CardProps) {
  return (
    <>
      <ItemLink href={c.href}>
        {c.photo}
        <div>
          {c.rating}
          {c.title}
          {c.price}
        </div>
      </ItemLink>
      {c.wish}
      {c.product.variants.length ? (
        <div className="bl-shades">
          {c.product.variants.map((v) => (
            <span key={v.color}>
              <i
                style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(v.colorHex) ? v.colorHex : "var(--tint)" }}
              />
              {c.quick(v.color, v.color)}
            </span>
          ))}
        </div>
      ) : (
        c.quick("Quick look")
      )}
    </>
  );
}
export function Listing(c: ListingProps) {
  return (
    <>
      {c.heading}
      <Categories shop={c.shop} photos />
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
      <header className="bl-title">
        <small className="sf-overline">{c.product.category}</small>
        {c.name}
      </header>
      <div className="bl-display">{c.gallery}</div>
      <section className="sf-buy">
        <div className="sf-caption">
          {c.price}
          {c.wish}
        </div>
        {c.options}
        {c.buy}
        {c.description && <Accordion title={c.labels?.details || "Product details"}>{c.description}</Accordion>}
        {c.specs}
      </section>
    </div>
  );
}
export function Gallery(c: GalleryProps) {
  return (
    <>
      {c.photo}
      <div className="bl-photos">
        {c.thumbs}
        {c.controls}
      </div>
    </>
  );
}
export function Bag(c: CartProps) {
  return (
    <>
      {c.heading}
      <ul className="bl-basket">
        {c.lines.map((l) => (
          <li key={l.key}>
            {l.photo}
            {l.info}
            {l.controls}
          </li>
        ))}
      </ul>
      <div className="sf-summary">
        {c.summary}
        {c.actions}
      </div>
    </>
  );
}
