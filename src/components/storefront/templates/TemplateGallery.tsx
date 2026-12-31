import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties } from "react";
import { storeUrl } from "@/lib/domain";
import { useSearchParams } from "react-router-dom";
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
  Sparkles,
  Tablet,
  X,
} from "lucide-react";
import type { ApiProduct, SellerWebsite, StoreTemplate, Plan } from "@/services/api";
import type { CopyPage } from "@/lib/storefrontCopy";
import { PagePicker, PagePreview, type PreviewProps as Props } from "./PagePreview";

import { StoreFrame } from "@/pages/storefront/Theme";
import { design } from "./registry";
import { sampleShop, studioDesign } from "./studioCollection";
import { Banner } from "@/premium/Campaign";
import type { Campaign } from "@/premium/campaignData";
import { useData } from "@/premium/api";
import "./gallery.css";
import { InspectedSlide } from "@/lib/previewRows";
import { PreviewFocus } from "@/components/seller/fields/PreviewFocus";
import type { Inspector } from "@/components/seller/fields/useInspector";

const devices = [
  ["Desktop", 1200, Monitor],
  ["Tablet", 768, Tablet],
  ["Mobile", 390, Smartphone],
] as const;
function Plans({ upgrade = false }: { upgrade?: boolean }) {
  return (
    <a className="tg-primary" href="/dashboard/billing" target="_blank" rel="noreferrer">
      {upgrade ? "Upgrade" : "View plans"} <ArrowUpRight size={15} />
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
export function Screen({
  store,
  website,
  products,
  width,
  mini = false,
  selectSection,
  inspector,
  page = "home",
  product = products[0],
}: { width: number; mini?: boolean; inspector?: Inspector; selectSection?: SelectSection; page?: CopyPage; product?: ApiProduct } & Props) {
  const holder = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState(0);
  useLayoutEffect(() => { if (holder.current) holder.current.scrollTop = 0; }, [page, product?.id]);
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
      data-page={page}
      onClick={(e) => {
        if (!selectSection || inspector?.quick || inspector?.reverse(e.currentTarget,e.clientX,e.clientY,width)) return;
        inspector?.clear();
        // Keep the shop inert, including checkout and all third-party widgets.
        // Hit-test rendered regions in viewport coordinates, including preview zoom.
        const hit = (selector: string) =>
          Array.from(e.currentTarget.querySelectorAll<HTMLElement>(selector)).find((node) => {
            const r = node.getBoundingClientRect();
            return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
          });
        if (hit(".sf-header,.sf-footer,.sf-legal")) return selectSection("copy");
        if (hit(".sf-notice")) return selectSection("hero");
        if (hit(".sf-further")) return selectSection("Story & social links");
        if (page === "product" && hit(".sf-buy h1,.sf-description,.sf-gallery"))
          return selectSection("featuredProducts", product?.id);
        const item = hit("[data-item]");
        if (item) return selectSection("featuredProducts", item.dataset.item);
        if (page !== "home") return selectSection("pageCopy");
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
            count={(page === "cart" || page === "checkout") && product ? 1 : 0}
            products={products}
            store={store}
            website={view}
            notices={
              !mini && website.features?.premiumTools && <PreviewBanners slug={store.slug} width={width} />
            }
          >
            <PagePreview page={page} product={product} store={store} website={view} products={products} />
          </StoreFrame>
        </div>
      )}
    </div>
  );
}

export function Controls({ width, set }: { width: number; set: (w: number) => void }) {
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
function PreviewSource({ sample, change }: { sample: boolean; change: (sample: boolean) => void }) {
  return <div className="tg-tools tg-source" role="group" aria-label="Preview content">
    <button type="button" aria-pressed={sample} onClick={() => change(true)}>Sample store</button>
    <button type="button" aria-pressed={!sample} onClick={() => change(false)}>My store</button>
  </div>;
}

function Demo({
  close,
  apply,
  start,
  initialPage = "home",
  startWithSample = false,
  product,
  ...props
}: Props & { close: () => void; apply?: ((id: string, customize?: boolean) => void) | null; start: number; initialPage?: CopyPage;
  startWithSample?: boolean; product?: ApiProduct }) {
  const dialog = usePreviewDialog();
  const [width, set] = useState(start);
  const [page, select] = useState(initialPage);
  const t = props.website.template;
  const [sample, setSample] = useState(startWithSample);
  const example = sample && sampleShop(t);

  return (
    <dialog ref={dialog} className="tg-modal" aria-label={t.name + " demo"} onCancel={close}>
      <header>
        <strong>
          {t.name} · {design(t.id).tier}
        </strong>
        {apply !== null && studioDesign(t.id) && <PreviewSource sample={sample} change={setSample}/>}
        <PagePicker page={page} select={select}/>
        <Controls width={width} set={set} />
        <button type="button" aria-label="Close demo" onClick={close}>
          <X size={20} />
        </button>
      </header>
      <Screen key={example ? "sample" : "store"} {...(example || props)} width={width} page={page}
        product={example ? example.products[0] : product}/>
      <footer>
        <span>{example ? "Sample images and products stay in this preview. Applying keeps your content." :
          "Preview only · Your live store is unchanged"}</span>
        <button onClick={close}>Cancel preview</button>
        {apply === null ? null : apply ? (
          <button
            className="tg-primary"
            onClick={() => {
              apply(t.id, true);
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
export function Preview({ inspector, selectSection, page, selectPage, ...props }: Props & {
  inspector:Inspector;
  selectSection: SelectSection; page: CopyPage; selectPage: (page: CopyPage) => void;
}) {
  const [width, set] = useState<number>();
  const [large, show] = useState(false);
  const root=useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(()=>matchMedia("(max-width:680px)").matches);
  useEffect(()=>{
    const media=matchMedia("(max-width:680px)");
    const update=()=>setCompact(media.matches);
    media.addEventListener("change",update);
    return ()=>media.removeEventListener("change",update);
  },[]);
  const device=inspector.active?.width || width || (compact ? 390 : inspector.quick && !matchMedia("(min-width:1024px)").matches ? 768 : 1200);
  const [productId, selectProduct] = useState("");
  const product = props.products.find(item => item.id === productId) || props.products[0];
  return (
    <section className="tg-preview" ref={root}>
      <header>
        <strong>Live preview</strong>
        <PagePicker page={page} select={selectPage}/>
        <Controls width={device} set={next=>{inspector.clear(); set(next);}} />
        <button
          type="button"
          title="Full-screen preview"
          aria-label="Full-screen preview"
          onClick={() => show(true)}
        >
          <Maximize size={17} />
        </button>
      </header>
      {["product", "cart", "checkout"].includes(page) && (
        <div className="tg-sample">
          {product ? <>
            <label>Preview item
              <select className="tg-picker" value={product.id} onChange={e => selectProduct(e.target.value)}>
                {props.products.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => selectSection("featuredProducts", product.id)}>Edit product</button>
          </> : <button type="button" onClick={() => selectSection("featuredProducts")}>Add a product</button>}
        </div>
      )}
      <PreviewFocus root={root} inspector={inspector} width={device} design={props.website.template.id}/>
      <InspectedSlide.Provider value={inspector.active?.slide}>
        <Screen {...props} page={page} product={product} selectSection={selectSection} width={device} inspector={inspector}/>
      </InspectedSlide.Provider>
      <a href={storeUrl(props.store)} target="_blank" rel="noreferrer">
        Live store <ArrowUpRight size={16} />
      </a>
      {large && <Demo {...props} initialPage={page} product={product} start={device} close={() => show(false)} apply={null} />}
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
  const [params, setParams] = useSearchParams();
  const [tier, filter] = useState("All");
  const [sample, setSample] = useState(true);
  const [compare, setCompare] = useState(false);
  const [demo, show] = useState<StoreTemplate>();
  const row = useRef<HTMLDivElement>(null);
  const catalog = saved.catalog || saved.templates;
  const studio = catalog.filter(t => studioDesign(t.id));
  const inStudio = params.get("collection") === "studio" && studio.length > 0;
  const active = inStudio ? "Studio" : tier;
  const changeFilter = (name: string) => {
    filter(name === "Studio" ? "All" : name);
    if (inStudio !== (name === "Studio")) {
      const next = new URLSearchParams(params);
      if (name === "Studio") next.set("collection", "studio");
      else next.delete("collection");
      setParams(next, { replace: true, preventScrollReset: true });
      find("");
    }
    row.current?.scrollTo(0, 0);
  };
  const included = (name: string, t: StoreTemplate) => {
    if (name === "All") return true;
    if (name === "Studio") return !!studioDesign(t.id);
    const ids = saved.templateAccess?.[name.toLowerCase() as Plan];
    if (ids) return ids.includes(t.id);
    // Keep the gallery readable during a rolling API update. Only saved.templates grants access.
    return name === "Premium" || design(t.id).tier === "Free" || design(t.id).tier === name;
  };
  const query = search.trim().toLowerCase();
  const term = query.match(/(?:^|\/)(wh-\d{4})(?=$|[/?#])/)?.[1] || query;
  const matches = catalog.filter((t) => {
    const meta = design(t.id);
    const reference = studioDesign(t.id)?.reference;
    return (
      included(active, t) &&
      [t.name.normalize("NFD").replace(/\p{M}/gu, ""), t.name, meta.industry, reference, reference && "Studio"]
        .join(" ")
        .toLowerCase()
        .includes(term)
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
            <span className="capitalize">{saved.plan}</span> · {saved.templates.length} of {catalog.length} included
            <br/>Selected · <b>{props.website.template.name}</b> &nbsp; Live ·{" "}
            {catalog.find((t) => t.id === saved.publishedTemplate)?.name || "Orbit"}
          </p>
        </div>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Search templates"
            placeholder="Search designs, industry or ID"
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
          {["All", ...(studio.length ? ["Studio"] : []), "Free", "Basic", "Premium"].map((name) => (
            <button
              key={name}
              aria-label={name}
              className={name === "Studio" ? "tg-studio-tab" : undefined}
              aria-pressed={active === name}
              onClick={() => changeFilter(name)}
            >
              {name === "Studio" && <Sparkles size={15} aria-hidden/>}
              {name} {name !== "All" && <span className="tg-count">{catalog.filter(t => included(name, t)).length}</span>}
            </button>
          ))}
        </div>
        {catalog.length > 1 && (
          <button className="tg-primary" type="button" disabled={busy} onClick={() => setCompare(true)}>
            <Columns2 size={16} aria-hidden /> Compare templates
          </button>
        )}
        {compare && <Comparison {...props} catalog={catalog} close={() => setCompare(false)} />}
        {!inStudio && matches.length > 1 && (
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
      {inStudio && <div className="tg-studio-heading">
        <div>
          <h4>Studio collection</h4>
          <p>{studio.filter(t => design(t.id).tier === "Basic").length} Basic designs · {studio.filter(t => design(t.id).tier === "Premium").length} Premium exclusives</p>
          <p>{sample ? "Sample content is for preview only. Your store keeps its own products and text." :
            "Previewing your current draft. Choose a design to edit it before publishing."}</p>
        </div>
        <PreviewSource sample={sample} change={setSample}/>
      </div>}
      <div className={inStudio ? "tg-row tg-studio-grid" : "tg-row"} ref={row}>
        {matches.map((t) => {
          const chosen = t.id === props.website.template.id;
          const locked = !allowed(t);
          const meta = design(t.id);
          const example = inStudio && sample && sampleShop(t);
          const previewOnly = locked || inStudio;
          return (
            <article key={t.id} data-design={t.id} data-plan={meta.tier} data-selected={chosen}>
              <div className="tg-hover">
                <Thumbnail {...(example || { ...props, website: { ...props.website, template: t } })}/>
                <button
                  className="tg-thumb"
                  aria-label={previewOnly ? "Preview " + t.name : t.name}
                  aria-pressed={previewOnly ? undefined : chosen}
                  aria-haspopup={previewOnly ? "dialog" : undefined}
                  disabled={busy}
                  onClick={() => (previewOnly ? show(t) : apply(t.id))}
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
                  <Plans upgrade />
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
          startWithSample={inStudio && sample}
          start={matchMedia("(max-width:680px)").matches ? 390 : 1200}
          close={() => show(undefined)}
          apply={allowed(demo) && !busy ? apply : undefined}
        />
      )}
    </section>
  );
}
