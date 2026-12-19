import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties } from "react";
import { storeUrl } from "@/lib/domain";
import {
  ArrowUpRight,
  Check,
  Columns2,
  PanelsTopLeft,
  Eye,
  ChevronLeft,
  ChevronRight,
  Crown,
  LockKeyhole,
  Maximize,
  Monitor,
  Search,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import type { ApiProduct, PublicWebsite, SellerWebsite, StoreSettings, StoreTemplate } from "@/services/api";

import { StoreFrame, StoreHome } from "@/pages/storefront/Theme";
import { design } from "./registry";
import { Banner } from "@/premium/Campaign";
import type { Campaign } from "@/premium/campaignData";
import { useData } from "@/premium/api";
import "./gallery.css";

type Props = { store: StoreSettings; website: PublicWebsite; products: ApiProduct[] };
const devices = [
  ["Desktop", 1200, Monitor],
  ["Tablet", 768, Tablet],
  ["Mobile", 390, Smartphone],
] as const;
function Plans() {
  return (
    <a className="tg-primary" href="/dashboard/billing" target="_blank" rel="noreferrer">
      View plans <ArrowUpRight size={15} />
    </a>
  );
}

function PreviewBanners({ slug, width }: { slug: string; width: number }) {
  const { data } = useData<{ rows: Campaign[]; now: string }>("/campaigns", slug);
  if (!data) return null;
  return (
    <>
      {data.rows.map((c) => (
        <Banner
          key={c._id}
          c={{ ...c, image: (width === 390 && c.mobile) || c.image || c.mobile, mobile: "" }}
          now={Date.parse(data.now)}
        />
      ))}
    </>
  );
}

type SelectSection = (section: string, productId?: string) => void;
function Screen({
  store,
  website,
  products,
  width,
  mini = false,
  selectSection,
}: { width: number; mini?: boolean; selectSection?: SelectSection } & Props) {
  const holder = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSpace(entry.contentRect.width));
    observer.observe(holder.current!);
    return () => observer.disconnect();
  }, []);
  const { hero } = website;
  // The browser's media query would otherwise resolve against the dashboard.
  const view = hero
    ? {
        ...website,
        hero: {
          ...hero,
          mobileImage: "",
          desktopImage: (width === 390 && hero.mobileImage) || hero.desktopImage || hero.mobileImage,
        },
      }
    : website;
  return (
    <div
      className="tg-screen"
      data-selectable={!!selectSection}
      onClick={(e) => {
        if (!selectSection) return;
        // Keep the shop inert, including checkout and all third-party widgets.
        // Hit-test rendered regions in viewport coordinates, including preview zoom.
        const hit = (selector: string) =>
          Array.from(e.currentTarget.querySelectorAll<HTMLElement>(selector)).find((node) => {
            const r = node.getBoundingClientRect();
            return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
          });
        if (hit(".sf-header,.sf-footer,.sf-legal")) return selectSection("copy");
        if (hit(".sf-further")) return selectSection("Story & social links");
        if (hit(".sf-notice")) return selectSection("hero");
        const product = hit("[data-item]");
        if (product) return selectSection("featuredProducts", product.dataset.item);
        const spotlight = hit(".sf-feature, .sf-spot-controls a, .sf-film a");
        if (spotlight)
          return selectSection("featuredProducts", spotlight.getAttribute("href")?.split("/products/")[1]);
        const areas = {
          ".sf-categories": "categories",
          ".sf-shelf,.sf-grid,.sf-feature,.sf-spotlight,.sf-arrivals": "featuredProducts",
          ".sf-editions": "promotionalBanners",
          ".sf-story,.sf-assist": "about",
          ".sf-hero,.sf-promises": "hero",
        };
        for (const [selector, section] of Object.entries(areas)) {
          if (hit(selector)) return selectSection(section);
        }
      }}
      tabIndex={0}
      aria-label="Scroll preview"
      ref={holder}
    >
      {space > 0 && (
        <div
          ref={(node) => {
            if (node) node.inert = true;
          }}
          aria-hidden="true"
          className="tg-window"
          style={
            {
              width,
              zoom: Math.min(1, (space - 1) / width),
              "--screen-height": width === 390 ? "844px" : "850px",
            } as CSSProperties
          }
        >
          <StoreFrame
            products={products}
            store={store}
            website={view}
            notices={
              !mini && website.features?.premiumTools && <PreviewBanners slug={store.slug} width={width} />
            }
          >
            <StoreHome store={store} website={view} products={products} />
          </StoreFrame>
        </div>
      )}
    </div>
  );
}

function Controls({ width, set }: { width: number; set: (w: number) => void }) {
  return (
    <div className="tg-tools">
      {devices.map(([name, size, Icon]) => (
        <button
          key={name}
          type="button"
          title={name + " preview"}
          aria-label={name + " preview"}
          aria-pressed={width === size}
          onClick={() => set(size)}
        >
          <Icon size={18} />
        </button>
      ))}
    </div>
  );
}

function usePreviewDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return dialog;
}

function Comparison({ catalog, close, ...props }: Props & { catalog: StoreTemplate[]; close: () => void }) {
  const dialog = usePreviewDialog();
  const [width, set] = useState(matchMedia("(max-width:680px)").matches ? 390 : 1200);
  const [ids, choose] = useState(() => [
    props.website.template.id,
    catalog.find((t) => t.id !== props.website.template.id)!.id,
  ]);
  return (
    <dialog ref={dialog} className="tg-modal tg-compare" aria-label="Compare templates" onCancel={close}>
      <header>
        <strong>Compare templates</strong>
        <Controls width={width} set={set} />
        <button type="button" aria-label="Close comparison" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <div className="tg-pair">
        {ids.map((id, i) => {
          const template = catalog.find((t) => t.id === id)!;
          return (
            <section key={i}>
              <label>
                <span>{i ? "B" : "A"}</span>
                <select
                  aria-label={i ? "Second design" : "First design"}
                  value={id}
                  onChange={(e) => choose(ids.map((prev, index) => (index === i ? e.target.value : prev)))}
                >
                  {catalog.map((t) => (
                    <option key={t.id} value={t.id} disabled={t.id === ids[1 - i]}>
                      {t.name} · {design(t.id).tier}
                    </option>
                  ))}
                </select>
              </label>
              <Screen key={id + width} {...props} width={width} website={{ ...props.website, template }} />
            </section>
          );
        })}
      </div>
      <footer>
        <span>Both previews use your unsaved content. Your live store is unchanged.</span>
        <button type="button" onClick={close}>
          Done
        </button>
      </footer>
    </dialog>
  );
}
function Demo({
  close,
  apply,
  start,
  ...props
}: Props & { close: () => void; apply?: ((id: string) => void) | null; start: number }) {
  const dialog = usePreviewDialog();
  const [width, set] = useState(start);
  const t = props.website.template;

  return (
    <dialog ref={dialog} className="tg-modal" aria-label={t.name + " demo"} onCancel={close}>
      <header>
        <strong>
          {t.name} · {design(t.id).tier}
        </strong>
        <Controls width={width} set={set} />
        <button type="button" aria-label="Close demo" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <Screen {...props} width={width} />
      <footer>
        <span>Preview only · Your live store is unchanged</span>
        <button onClick={close}>Cancel preview</button>
        {apply === null ? null : apply ? (
          <button
            className="tg-primary"
            onClick={() => {
              apply(t.id);
              close();
            }}
          >
            Apply template
          </button>
        ) : (
          <Plans />
        )}
      </footer>
    </dialog>
  );
}
export function Preview({ selectSection, ...props }: Props & { selectSection?: SelectSection }) {
  const [width, set] = useState(() => (matchMedia("(max-width:680px)").matches ? 390 : 1200));
  const [large, show] = useState(false);
  return (
    <section className="tg-preview">
      <header>
        <strong>Live preview</strong>
        <Controls width={width} set={set} />
        <button
          type="button"
          title="Full-screen preview"
          aria-label="Full-screen preview"
          onClick={() => show(true)}
        >
          <Maximize size={17} />
        </button>
      </header>
      <Screen {...props} selectSection={selectSection} width={width} />
      <a href={storeUrl(props.store)} target="_blank" rel="noreferrer">
        Live store <ArrowUpRight size={16} />
      </a>
      {large && <Demo {...props} start={width} close={() => show(false)} apply={null} />}
    </section>
  );
}

// Keep out-of-view thumbnails unmounted and reuse the real responsive layout.
function Thumbnail(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current!;
    node.inert = true;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: "120px",
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="tg-peek" aria-hidden ref={ref}>
      {visible && <Screen {...props} products={props.products.slice(0, 6)} width={1200} mini />}
    </div>
  );
}
export function TemplateGallery({
  saved,
  busy,
  apply,
  ...props
}: Props & { saved: SellerWebsite; busy: boolean; apply: (id: string, customize?: boolean) => void }) {
  const [search, find] = useState("");
  const [tier, filter] = useState("All");
  const [compare, setCompare] = useState(false);
  const [demo, show] = useState<StoreTemplate>();
  const row = useRef<HTMLDivElement>(null);
  const catalog = saved.catalog || saved.templates;
  const matches = catalog.filter((t) => {
    const meta = design(t.id);
    return (
      (tier === "All" || meta.tier === tier) &&
      [t.name.normalize("NFD").replace(/\p{M}/gu, ""), t.name, meta.industry]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    );
  });
  const allowed = (t: StoreTemplate) => saved.templates.some((x) => x.id === t.id);
  const browse = (dir: number) => {
    const el = row.current;
    if (el)
      el.scrollBy({
        left: dir * (el.firstElementChild!.clientWidth + 16),
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
  };
  return (
    <section className="tg-market" aria-label="Template gallery">
      <header>
        <div>
          <h3>
            <PanelsTopLeft size={20} aria-hidden />
            Template gallery
          </h3>
          <p>
            Selected · <b>{props.website.template.name}</b> &nbsp; Live ·{" "}
            {catalog.find((t) => t.id === saved.publishedTemplate)?.name || "Orbit"}
          </p>
        </div>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Search templates"
            placeholder="Search by name or industry"
            value={search}
            onChange={(e) => {
              find(e.target.value);
              row.current?.scrollTo(0, 0);
            }}
          />
        </label>
      </header>
      {saved.usingFallback && (
        <p className="tg-note">
          {props.website.template.name} is the fallback on {saved.plan}. Your {saved.retainedTemplate} design
          is saved and will return when eligible. You can still edit and publish your content.
        </p>
      )}
      <div className="tg-bar">
        <div className="tg-tools">
          {["All", "Free", "Basic", "Premium"].map((name) => (
            <button
              key={name}
              aria-pressed={tier === name}
              onClick={() => {
                filter(name);
                row.current?.scrollTo(0, 0);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {catalog.length > 1 && (
          <button className="tg-primary" type="button" disabled={busy} onClick={() => setCompare(true)}>
            <Columns2 size={16} aria-hidden /> Compare templates
          </button>
        )}
        {compare && <Comparison {...props} catalog={catalog} close={() => setCompare(false)} />}
        {matches.length > 1 && (
          <div className="tg-pager">
            <button aria-label="Previous templates" onClick={() => browse(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="More templates" onClick={() => browse(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div className="tg-row" ref={row}>
        {matches.map((t) => {
          const chosen = t.id === props.website.template.id;
          const locked = !allowed(t);
          const meta = design(t.id);
          return (
            <article key={t.id} data-design={t.id} data-selected={chosen}>
              <div className="tg-hover">
                <Thumbnail {...props} website={{ ...props.website, template: t }} />
                <button
                  className="tg-thumb"
                  aria-label={locked ? "Preview " + t.name : t.name}
                  aria-pressed={chosen}
                  disabled={busy}
                  onClick={() => (locked ? show(t) : apply(t.id))}
                />
              </div>
              <div className="tg-caption">
                <b>
                  {t.name}
                  {chosen && <Check size={17} />}
                </b>
                <span data-tier={meta.tier}>
                  {locked && <LockKeyhole size={12} />}
                  {meta.tier === "Premium" && <Crown size={14} />}
                  {meta.tier}
                </span>
              </div>
              <p>
                <strong>{meta.industry}</strong>
                {saved.publishedTemplate === t.id && <span className="tg-live">Live</span>}
                <br />
                {meta.description}
              </p>
              <div className="tg-palette" aria-label={t.name + " recommended colors"} role="img">
                {[t.primaryColor, t.secondaryColor, t.backgroundColor, t.textColor].map((color, i) => (
                  <i key={i} style={{ backgroundColor: color }} />
                ))}
              </div>
              <div className="tg-buttons">
                <button onClick={() => show(t)} disabled={busy}>
                  <Eye size={15} aria-hidden /> View demo
                </button>
                {locked ? (
                  <Plans />
                ) : (
                  <button className="tg-primary" disabled={busy} onClick={() => apply(t.id, true)}>
                    {chosen ? "Customize" : "Use template"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {!matches.length && <p>No matching designs. Try another name or industry.</p>}
      </div>
      {demo && (
        <Demo
          {...props}
          website={{ ...props.website, template: demo }}
          start={matchMedia("(max-width:680px)").matches ? 390 : 1200}
          close={() => show(undefined)}
          apply={allowed(demo) && !busy ? apply : undefined}
        />
      )}
    </section>
  );
}
