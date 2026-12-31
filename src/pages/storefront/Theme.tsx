import { FurtherLinks, StoreMetadata } from "./Information";
import { CookieSettings } from "@/components/CookieConsent";
import { Announcement } from "@/components/storefront/templates/Motion";
import { StoreIdentity } from "@/premium/Identity";
import { HeartButton, RatingLabel } from "@/premium/Wishlist";
import { Promotions } from "@/premium/Campaign";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, Search, ShoppingBag } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { ApiProduct, PublicWebsite, StoreSettings } from "@/services/api";
import "./theme.css";
import { HeroArt } from "@/components/storefront/templates/HeroArt";
import { storeMonogram } from "@/components/storefront/templates/brand";
import {
  imageOf,
  money,
  priceOf,
  readable,
  themeStyle,
} from "@/components/storefront/templates/presentation";
import { design, type HomeProps } from "@/components/storefront/templates/registry";
import "@/components/storefront/templates/shared.css";

import type { Layout, Quick, Chrome } from "@/components/storefront/templates/types";
import { DesignContext, useDesign } from "@/components/storefront/templates/types";
import { Panel, SearchPanel, Directory } from "@/components/storefront/templates/Primitives";
import "@/components/storefront/templates/experience.css";
import "@/components/storefront/templates/atelier.css";
import "@/components/storefront/templates/finish.css";
export function LoadingDesign({ id, message }: { id: string; message: string }) {
  const Symbol = design(id).symbol;
  return (
    <div role="status" className="sf-skeleton">
      <Symbol size={44} strokeWidth={1.2} />
      <span>{message}</span>
    </div>
  );
}

type Identity = Pick<StoreSettings, "name" | "slug" | "logo">;
type ThemeProps = {
  store: Identity;
  website: PublicWebsite;
  children: ReactNode;
  notices?: ReactNode;
  account?: ReactNode;
  count?: number;
  products: ApiProduct[];
  cart?: ReactNode;
  quickView?: (q: Quick) => ReactNode;
};


export function StoreFrame({
  store,
  website,
  products,
  account,
  notices,
  cart,
  quickView,
  count = 0,
  children,
}: ThemeProps) {
  const { pathname } = useLocation();
  const root = "/s/" + store.slug;
  const { announcement, about, contact } = website;
  const bg = announcement?.backgroundColor || website.branding.primaryColor || website.template.primaryColor;
  const copy = website.labels;
  const links = [
    [copy?.home || "Home", ""],
    [copy?.products || "Products", "/products"],
  ];
  if (about?.enabled && (about.description || about.brandStory || about.mission))
    links.push([copy?.about || "About", "/about"]);
  if (
    contact?.enabled &&
    (contact.email || contact.phone || contact.address || contact.mapLink || contact.workingHours)
  )
    links.push([copy?.contact || "Contact", "/contact"]);
  const style = themeStyle(website);
  const id = website.template.id;

  const [renderer, setRenderer] = useState<{ id: string; layout: Layout }>();
  const [panel, open] = useState<Quick | "cart" | "search">();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    setFailed(false);
    open(undefined);
    design(id)
      .load()
      .then((layout) => {
        if (current) setRenderer({ id, layout });
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [id]);
  const layout = renderer?.id === id ? renderer.layout : undefined;
  const shop = { store, website, products };
  const preview = !account;
  const [brokenLogo, setBrokenLogo] = useState("");
  const uploaded = store.logo && store.logo !== brokenLogo;
  const logo = uploaded ? store.logo : storeMonogram(store.name, website.branding.primaryColor || website.template.primaryColor);
  const mark = (
    <span className="sf-mark" data-long={store.name.length > 24 || undefined}>
      <img key={logo} src={logo} alt="" width={44} height={44} data-uploaded={uploaded || undefined}
        onError={uploaded ? () => setBrokenLogo(store.logo) : undefined} />
      <span>{store.name}</span>
    </span>
  );
  const directory = products.length ? (
    <Directory shop={shop} photos={["bloom", "terra", "nexus", "pawprint", "haven"].includes(id)} />
  ) : null;
  const nav = (footer = false) => (
    <nav aria-label={footer ? "Footer navigation" : "Store navigation"}>
      {links.map(([name, path]) => (
        <NavLink data-nav={preview ? path.slice(1) || "home" : undefined} key={path} end={!path} to={root + path}>
          {name}
        </NavLink>
      ))}
    </nav>
  );
  const { Header, Mobile, Footer } = layout || {};
  const overlaySearch = ["eclipse", "velocity", "lumiere", "nexus", "vista", "relay"].includes(id);
  const drawer = cart && !["orbit", "maison", "terra"].includes(id);
  const tools = (
    <div className="sf-actions">
      <Link
        to={root + "/products?search="}
        aria-label={copy?.search || "Search products"}
        aria-haspopup={overlaySearch && !preview ? "dialog" : undefined}
        onClick={(e) => {
          if (overlaySearch && !preview && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            open("search");
          }
        }}
      >
        <Search size={20} />
      </Link>
      {account}
      <Link
        className="sf-cart"
        aria-label={(copy?.cartLink || "Cart") + " (" + count + ")"}
        data-count={count}
        aria-haspopup={drawer && pathname !== root + "/cart" ? "dialog" : undefined}
        to={root + "/cart"}
        onClick={(e) => {
          if (drawer && !e.metaKey && !e.ctrlKey && pathname !== root + "/cart") {
            e.preventDefault();
            open("cart");
          }
        }}
      >
        <ShoppingBag size={18} />
        {copy?.cartLink || "Cart"} ({count})
      </Link>
    </div>
  );
  const chrome: Chrome = {
    ...shop,
    root,
    brand: (
      <Link className="sf-brand" to={root}>
        {mark}
      </Link>
    ),
    mark,
    menu: null,
    nav: nav(),
    tools,
    directory,
    legal: (
      <div className="sf-legal">
        {copy?.footer && <span data-footer-note="">{copy.footer}</span>}
        {website.identity?.footer && <span>{website.identity.footer}</span>}
        <span>
          © {new Date().getFullYear()} {store.name}
        </span>
        {!preview && <CookieSettings />}
      </div>
    ),
    contact: links.some(([, path]) => path === "/contact") ? (
      <Link data-invitation="" to={root + "/contact"}>
        {copy?.contactHeading || "Get in touch"} <ArrowUpRight size={16} />
      </Link>
    ) : null,
  };
  const { key: pageKey } = useLocation();
  const menu = (
    <Sheet key={pageKey}>
      <SheetTrigger className="sf-menu" aria-label="Open menu">
        <Menu size={22} />
      </SheetTrigger>
      <SheetContent
        side={["eclipse", "bloom", "confetti"].includes(id) ? "bottom" : ["velocity","vista","filigree"].includes(id) ? "right" : "left"}
        className={
          "sf-drawer" + (["prism", "velocity", "lumiere","pawprint","halftone"].includes(id) ? " w-full sm:max-w-none" : "")
        }
        data-template={id}
        style={style}
        aria-describedby={undefined}
      >
        <SheetTitle className="sr-only">{store.name} menu</SheetTitle>
        {Mobile && (
          <Mobile
            {...chrome}
            nav={
              <div className="sf-mobile-links">
                {links.map(([name, path]) => (
                  <SheetClose asChild key={path}>
                    <Link to={root + path}>
                      {name}
                      <ArrowUpRight size={20} />
                    </Link>
                  </SheetClose>
                ))}
              </div>
            }
          />
        )}
      </SheetContent>
    </Sheet>
  );
  const close = () => open(undefined);
  return (
    <div className="sf" data-template={id} data-layout={website.template.layout} style={style}>
      <DesignContext.Provider value={{ layout, id, preview, labels: copy, quick: quickView ? open : undefined }}>
        {failed && (
          <div role="alert">
            Could not load storefront design. <button onClick={() => location.reload()}>Reload</button>
          </div>
        )}
        {account && (
          <StoreIdentity identity={website.identity} favicon={website.branding.favicon || logo} />
        )}
        {account && <StoreMetadata shop={shop} />}
        {notices}
        {account && website.features?.premiumTools && <Promotions slug={store.slug} />}
        {announcement?.enabled && announcement.text && (
          <div className="sf-notice" style={{ background: bg, color: readable(bg, announcement.textColor) }}>
            <Announcement
              text={announcement.text}
              href={announcement.link ? root + announcement.link : undefined}
            />
          </div>
        )}

        <header className="sf-header">{Header && <Header {...chrome} menu={menu} />}</header>
        <main className="sf-width sf-main">{children}</main>
        {Footer && <FurtherLinks shop={shop} />}
        {Footer && (
          <footer className="sf-width sf-footer">
            <Footer {...chrome} nav={nav(true)} />
          </footer>
        )}
        {!preview && panel === "search" && <SearchPanel shop={shop} close={close} />}
        {!preview && panel === "cart" && (
          <Panel title={copy?.cartTitle || "Shopping bag"} kind="bag" close={close}>
            {cart}
          </Panel>
        )}
        {!preview && panel && typeof panel === "object" && (
          <Panel title={copy?.quickView || "Quick view"} kind="quick" close={close}>
            {quickView?.(panel)}
          </Panel>
        )}
      </DesignContext.Provider>
    </div>
  );
}
export function ProductImage({
  src,
  mobile,
  hero,
  alt = "",
}: {
  alt?: string;
  src?: string;
  mobile?: string;
  hero?: boolean;
}) {
  const [failed, setFailed] = useState("");
  const [brokenMobile, setBrokenMobile] = useState("");
  const { id } = useDesign();
  const image = src || mobile;
  const Fallback = id && id !== "orbit" ? design(id).symbol : undefined;
  return image && failed !== image ? (
    <picture key={image}>
      {mobile && mobile !== brokenMobile && <source media="(max-width: 640px)" srcSet={mobile} />}
      <img
        src={image}
        alt={alt}
        decoding="async"
        {...(hero ? { fetchpriority: "high" } : {})}
        loading={hero ? "eager" : "lazy"}
        onError={e => {
          if (mobile && src && mobile !== src && brokenMobile !== mobile && e.currentTarget.currentSrc === new URL(mobile, location.href).href) {
            setBrokenMobile(mobile);
          } else setFailed(image);
        }}
      />
    </picture>
  ) : hero ? (
    <HeroArt id={id || "orbit"} />
  ) : (
    <div className="sf-art" aria-hidden>
      <svg viewBox="0 0 500 500" fill="none" stroke="currentColor" strokeWidth="2">
        {Fallback ? (
          <Fallback x="150" y="150" width="200" height="200" strokeWidth={0.65} />
        ) : (
          Array.from({ length: 3 }, (_, i) => (
            <ellipse
              key={i}
              cx="250"
              cy="250"
              rx="188"
              ry="82"
              transform={"rotate(" + i * 60 + " 250 250)"}
            />
          ))
        )}
      </svg>
    </div>
  );
}

function CardPhoto({ product }: { product: ApiProduct }) {
  const photos = Array.from(new Set([...product.images, ...product.variants.flatMap((v) => v.images)]));
  const [current, select] = useState(0);
  const [hover, setHover] = useState<number>();
  const active = hover ?? current;
  const touch = useRef<[number, number]>();
  const sold = product.variants.length > 0 && !product.variants.some((v) => v.sizes.some((s) => s.stock > 0));
  return (
    <div
      className="sf-image"
      data-browsing={hover !== undefined || undefined}
      onPointerMove={(e) => {
        if (photos.length < 2 || e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        const fraction = (e.clientX - box.left) / box.width;
        const slot = Math.max(0, Math.min(photos.length - 1, Math.floor(fraction * photos.length)));
        if (hover !== slot) setHover(slot);
      }}
      onPointerLeave={() => setHover(undefined)}
      onTouchStart={(e) => {
        if (photos.length < 2 || e.currentTarget.closest(".sf-slider")) return;
        touch.current = [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current[0],
          dy = e.changedTouches[0].clientY - touch.current[1];
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5)
          select((i) => (i + (dx < 0 ? 1 : -1) + photos.length) % photos.length);
        touch.current = undefined;
      }}
    >
      <ProductImage src={photos[active] || imageOf(product)} />
      {photos.length > 1 && (
        <div className="sf-photo-meter" aria-hidden>
          <i style={{width: 100 / photos.length + "%", transform: "translateX(" + active*100 + "%)"}}/>
        </div>
      )}
      {sold && <b className="sf-unavailable">Sold out</b>}
      {photos.length > 1 && (
        <div className="sf-alt">
          <ProductImage src={photos[(current + 1) % photos.length]} />
        </div>
      )}
    </div>
  );
}

export function ProductGrid({ products, root }: { products: ApiProduct[]; root: string }) {
  const { layout, quick, preview, labels } = useDesign();
  if (!layout) return null;
  const { Card } = layout;
  return (
    <div className="sf-grid">
      {products.map((product, index) => {
        const { from, amount } = priceOf(product);
        return (
          <div key={product.id} data-item={product.id} className="sf-cell relative min-w-0">
            <Card
              product={product}
              index={index}
              href={root + "/products/" + product.id}
              title={<h3>{product.name}{product.personalization&&product.personalization.mode!=="off"&&(product.personalization.mode==="paused"||product.personalization.badge!==false)&&<small className="pd-badge">{product.personalization.mode==="paused"?"Temporarily unavailable":product.personalization.button||"Personalize"}</small>}</h3>}
              price={
                <p className="sf-price">
                  {from ? "From " : ""}
                  {money(amount)}
                </p>
              }
              photo={<CardPhoto product={product} />}
              rating={<RatingLabel id={product.id} />}
              wish={<HeartButton id={product.id} />}
              quick={(label, color) => (
                <button
                  className="sf-quick"
                  aria-haspopup="dialog"
                  type="button"
                  data-copy="quickView" disabled={preview}
                  aria-label={(labels?.quickView || label) + " · " + product.name}
                  onClick={() => quick?.({ product, color })}
                >
                  {labels?.quickView || label}
                  <ArrowUpRight size={16} />
                </button>
              )}
            />
          </div>
        );
      })}
    </div>
  );
}
export function StoreHome(props: HomeProps) {
  const Home = useDesign().layout?.default;
  const c=props.website.customShop;
  const selected=c?.enabled?props.products.filter(p=>c.productIds.includes(p.id)&&p.personalization&&["required","optional"].includes(p.personalization.mode)):[];
  return Home ? (<>
    <Home {...props} />
    {c&&selected.length>0&&<section className="pd-feature" data-section="personal">
      <div>{c.image&&<img data-personal="image" alt="Personalized product example" src={c.image}/>}
      <div><h2 data-personal="title">{c.title||"How customization works"}</h2>
      <ol data-personal="steps">{c.steps.split("\n").filter(Boolean).map((step,i)=><li key={i}>{step}</li>)}</ol>
      <strong data-personal="lead">{c.lead}</strong><p data-personal="instructions">{c.instructions}</p></div></div>
      <ProductGrid products={selected} root={"/s/"+props.store.slug}/>
    </section>}</>
  ) : (
    <LoadingDesign id={props.website.template.id} message="Loading collection…" />
  );
}
