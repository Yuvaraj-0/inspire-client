import { StoreIdentity } from "@/premium/Identity";
import { HeartButton, RatingLabel } from "@/premium/Wishlist";
import { Promotions } from "@/premium/Campaign";
import { useState, useEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, Search, ShoppingBag } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { ApiProduct, PublicWebsite, StoreSettings } from "@/services/api";
import "./theme.css";
import { imageOf, money, priceOf, readable, themeStyle } from "@/components/storefront/templates/presentation";
import { design, type HomeProps } from "@/components/storefront/templates/registry";
import "@/components/storefront/templates/shared.css";

import type { Layout, Quick, Chrome } from "@/components/storefront/templates/types";
import { DesignContext, useDesign } from "@/components/storefront/templates/types";
import { Panel, SearchPanel, Directory } from "@/components/storefront/templates/Primitives";
import "@/components/storefront/templates/experience.css";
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
function Mark({ store, id }: { store: Identity; id: string }) {
  const Icon = design(id).symbol;
  const [failed, setFailed] = useState("");
  return (
    <span className="sf-mark" data-long={store.name.length > 24 || undefined}>
      {store.logo && failed !== store.logo ? (
        <img src={store.logo} alt="" onError={() => setFailed(store.logo)} />
      ) : id !== "orbit" ? (
        <Icon aria-hidden stroke="var(--brand)" strokeWidth={1.5} />
      ) : (
        <svg viewBox="0 0 40 40" fill="none" stroke="var(--brand)" strokeWidth="3.6" aria-hidden>
          {[0, 60, 120].map((a) => (
            <ellipse key={a} cx="20" cy="20" rx="17" ry="7" transform={"rotate(" + a + " 20 20)"} />
          ))}
        </svg>
      )}
      <span>{store.name}</span>
    </span>
  );
}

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
  const links = [
    ["Home", ""],
    ["Products", "/products"],
  ];
  if (about?.enabled && (about.description || about.brandStory || about.mission)) links.push(["About", "/about"]);
  if (contact?.enabled && (contact.email || contact.phone || contact.address || contact.mapLink))
    links.push(["Contact", "/contact"]);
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
  const mark = <Mark store={store} id={id} />;
  const directory = products.length ? (
    <Directory shop={shop} photos={["bloom", "terra", "nexus"].includes(id)} />
  ) : null;
  const nav = (footer = false) => (
    <nav aria-label={footer ? "Footer navigation" : "Store navigation"}>
      {links.map(([name, path]) => (
        <NavLink key={path} end={!path} to={root + path}>
          {name}
        </NavLink>
      ))}
    </nav>
  );
  const { Header, Mobile, Footer } = layout || {};
  const overlaySearch = ["eclipse", "velocity", "lumiere", "nexus"].includes(id);
  const drawer = cart && !["orbit", "maison", "terra"].includes(id);
  const tools = (
    <div className="sf-actions">
      <Link
        to={root + "/products?search="}
        aria-label="Search products"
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
        aria-label={"Cart (" + count + ")"}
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
        Cart ({count})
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
        {website.identity?.footer && <span>{website.identity.footer}</span>}
        <span>
          © {new Date().getFullYear()} {store.name}
        </span>
      </div>
    ),
    contact: links.some(([, path]) => path === "/contact") ? (
      <Link to={root + "/contact"}>
        Get in touch <ArrowUpRight size={16} />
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
        side={["eclipse", "bloom"].includes(id) ? "bottom" : id === "velocity" ? "right" : "left"}
        className={"sf-drawer" + (["prism", "velocity", "lumiere"].includes(id) ? " w-full sm:max-w-none" : "")}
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
      <DesignContext.Provider value={{ layout, id, preview, quick: quickView ? open : undefined }}>
        {failed && (
          <div role="alert">
            Could not load storefront design. <button onClick={() => location.reload()}>Reload</button>
          </div>
        )}
        {account && (
          <StoreIdentity identity={website.identity} favicon={website.branding.favicon} name={store.name} />
        )}
        {notices}
        {account && website.features?.premiumTools && <Promotions slug={store.slug} />}
        {announcement?.enabled && announcement.text && (
          <div className="sf-notice" style={{ background: bg, color: readable(bg, announcement.textColor) }}>
            {announcement.link ? (
              <Link to={root + announcement.link}>{announcement.text} ↗</Link>
            ) : (
              announcement.text
            )}
          </div>
        )}

        <header className="sf-header">{Header && <Header {...chrome} menu={menu} />}</header>
        <main className="sf-width sf-main">{children}</main>
        {Footer && (
          <footer className="sf-width sf-footer">
            <Footer {...chrome} nav={nav(true)} />
          </footer>
        )}
        {!preview && panel === "search" && <SearchPanel shop={shop} close={close} />}
        {!preview && panel === "cart" && (
          <Panel title="Shopping bag" kind="bag" close={close}>
            {cart}
          </Panel>
        )}
        {!preview && panel && typeof panel === "object" && (
          <Panel title="Quick view" kind="quick" close={close}>
            {quickView?.(panel)}
          </Panel>
        )}
      </DesignContext.Provider>
    </div>
  );
}
export function ProductImage({ src, mobile, hero }: { src?: string; mobile?: string; hero?: boolean }) {
  const [failed, setFailed] = useState("");
  const { id } = useDesign();
  const image = src || mobile;
  const Fallback = id && id !== "orbit" ? design(id).symbol : undefined;
  return image && failed !== image ? (
    <picture>
      {mobile && <source media="(max-width: 640px)" srcSet={mobile} />}
      <img src={image} alt="" loading={hero ? "eager" : "lazy"} onError={() => setFailed(image)} />
    </picture>
  ) : (
    <div className="sf-art" aria-hidden>
      <svg viewBox="0 0 500 500" fill="none" stroke="currentColor" strokeWidth="2">
        {Fallback ? (
          <Fallback x="150" y="150" width="200" height="200" strokeWidth={0.65} />
        ) : (
          Array.from({ length: 3 }, (_, i) => (
            <ellipse key={i} cx="250" cy="250" rx="188" ry="82" transform={"rotate(" + i * 60 + " 250 250)"} />
          ))
        )}
      </svg>
    </div>
  );
}

export function ProductGrid({ products, root }: { products: ApiProduct[]; root: string }) {
  const { layout, quick, preview } = useDesign();
  if (!layout) return null;
  const { Card } = layout;
  return (
    <div className="sf-grid">
      {products.map((product, index) => {
        const { from, amount } = priceOf(product);
        const alt = product.images[1];
        return (
          <div key={product.id} className="sf-cell relative min-w-0">
            <Card
              product={product}
              index={index}
              href={root + "/products/" + product.id}
              title={<h3>{product.name}</h3>}
              price={
                <p className="sf-price">
                  {from ? "From " : ""}
                  {money(amount)}
                </p>
              }
              photo={
                <div className="sf-image">
                  <ProductImage src={imageOf(product)} />
                  {alt && (
                    <div className="sf-alt">
                      <ProductImage src={alt} />
                    </div>
                  )}
                </div>
              }
              rating={<RatingLabel id={product.id} />}
              wish={<HeartButton id={product.id} />}
              quick={(label, color) => (
                <button
                  className="sf-quick"
                  aria-haspopup="dialog"
                  type="button"
                  disabled={preview}
                  aria-label={label + " · " + product.name}
                  onClick={() => quick?.({ product, color })}
                >
                  {label}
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
  return Home ? (
    <Home {...props} />
  ) : (
    <LoadingDesign id={props.website.template.id} message="Loading collection…" />
  );
}
