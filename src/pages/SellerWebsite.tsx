import {Collection} from "@/designs/Collection";
import { Field } from "@/components/seller/fields/Field";
import { FieldContext, useInspector } from "@/components/seller/fields/useInspector";
import PageGuide, { type GuideHandle } from "@/components/seller/guide/PageGuide";
import { destinationResolver } from "@/lib/storefrontLinks";
import { WebsiteCopy, PageCopy, CatalogueDialog } from "@/components/seller/WebsiteTools";
import type { CopyPage } from "@/lib/storefrontCopy";
import { WebsiteBrand } from "@/components/seller/WebsiteBrand";
import { StoreSections } from "@/components/seller/StoreSections";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useOutletContext } from "react-router-dom";
import DraftPreview from "@/components/storefront/templates/DraftPreview";
import { Send, Save, ChevronDown, RotateCcw } from "lucide-react";
import { useSellerData } from "@/components/seller/sellerData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ApiError, getSellerWebsite, saveWebsite, sellerProducts, uploadBanner, uploadWebsiteImage,
  type ApiProduct, type SellerWebsite, type StoreSettings, type WebsiteDraft,
} from "@/services/api";
import { readable } from "@/components/storefront/templates/presentation";
import { useData } from "@/premium/api";
import type { Brand } from "@/premium/Identity";
import { Preview, TemplateGallery } from "@/components/storefront/templates/TemplateGallery";
import { studioDesign } from "@/components/storefront/templates/studioCollection";

const colorFields = { primaryColor:"Buttons", secondaryColor:"Accent", backgroundColor:"Background", textColor:"Text" } as const;
const fonts = { headingFont:"Headings", bodyFont:"Body text" } as const;
const images = { desktopImage: "Desktop banner", mobileImage: "Mobile banner" } as const;
type Banner = keyof typeof images;
type Selected = { file: File; local: string };
const bannerKeys = Object.keys(images) as Banner[];

function Editor({ initial, store, products }: { initial: SellerWebsite; store: StoreSettings; products: ApiProduct[] }) {
  const cache = useQueryClient();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(saved.draft);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState("");
  const [pendingLogo, setPendingLogo] = useState<string>();
  const previewStore = pendingLogo === undefined ? store : { ...store, logo: pendingLogo };
  const [active, setActive] = useState("");
  const [page, selectPage] = useState<CopyPage>("home");
  const [catalogue, manage] = useState<ApiProduct | "new">();
  const tools = {
    personal:"Personalized products",
    pageCopy: "Page text", hero: "Banner", copy: "Labels", "Homepage sections": "Order",
    "Featured selection": "Products & collections", "Slides & promotions": "Slides",
    about: "About and contact", "Story & social links": "Story & links",
    "FAQs & policies": "Policies", "Search & sharing": "SEO", style: "Style"
  };
  function focusSection(key: string, item?: string) {
    if (busy) return;
    inspector.clear();
    const product = item && products.find(p=>p.id===item);
    if (product) {manage(product); return;}
    const group = ({featuredProducts:"Featured selection",categories:"Featured selection",newArrivals:"Featured selection",contact:"about",promotionalBanners:"Slides & promotions"} as Record<string,string>)[key] || key;
    if (["personal","hero", "Homepage sections", "Slides & promotions"].includes(group)) selectPage("home");
    setActive(group);
    requestAnimationFrame(()=>{
      const panel = settings.current?.querySelector<HTMLElement>('[data-editor="'+group+'"]');
      if(!panel) return;
      if(panel instanceof HTMLDetailsElement) panel.open=true;
      panel.tabIndex=-1;
      panel.style.scrollMarginTop=(toolbar.current?.offsetHeight || 100)+14+"px";
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:"start"});
    });
  }
  function refreshProducts() {
    void cache.invalidateQueries({queryKey:["seller"],predicate:q=>["products","overview"].includes(String(q.queryKey[2]))});
    void cache.invalidateQueries({queryKey:["public-store",store.slug]});
    void cache.invalidateQueries({queryKey:["public-product"]});
  }
  // A local choice can temporarily become locked while billing is open in another tab.
  const pendingTemplate = useRef<string>();
  const inspector = useInspector(draft, products.length, selectPage);
  const settings = useRef<HTMLFieldSetElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const guide = useRef<GuideHandle>(null);
  const jumpToReturns=useRef(new URLSearchParams(location.search).get("section")==="returns");
  useEffect(()=>{
    if(!jumpToReturns.current)return;
    jumpToReturns.current=false;
    setActive("FAQs & policies");
    selectPage("return-policy");
    requestAnimationFrame(()=>{
      const policy=settings.current?.querySelector('[data-help="return-policy"]');
      const group=policy?.closest("details");
      if(group)group.open=true;
      policy?.scrollIntoView({block:"center"});
    });
  },[]);
  // Dock the floating help button in the sticky mobile toolbar while editing.
  useEffect(()=>{
    const bar=toolbar.current;
    if(!bar) return;
    const pinned=()=>bar.toggleAttribute("data-pinned",bar.getBoundingClientRect().top <= (parseFloat(getComputedStyle(bar).top) || 0) + 1);
    pinned();
    window.addEventListener("scroll",pinned,{passive:true});
    window.addEventListener("resize",pinned);
    return ()=>{
      window.removeEventListener("scroll",pinned);
      window.removeEventListener("resize",pinned);
    };
  },[]);
  // Keep extra image selections through failed uploads, edits, and section reordering.
  const selections = useRef(new Map<string,{file:File; folder:Parameters<typeof uploadWebsiteImage>[1]}>());
  const files = useRef<Partial<Record<Banner, Selected>>>({});
  const { branding, hero, announcement, about, contact } = draft;
  const template = saved.templates.find(t => t.id === draft.template)!;
  const studio = studioDesign(template.id);
  const dirty = draft !== saved.draft;
  useEffect(() => {
    if (!dirty && pendingLogo === undefined) return;
    function leave(event: MouseEvent) {
      const link=event.target instanceof Element && event.target.closest("a");
      if (!link || event.defaultPrevented || link.target || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.pathname === "/dashboard/billing") {
        event.preventDefault();
        window.open(link.href,"_blank","noopener,noreferrer");
      } else if (link.pathname !== location.pathname && !confirm("Discard unsaved website changes?")) {
        event.preventDefault();
      }
    }
    document.addEventListener("click", leave, true);
    return () => document.removeEventListener("click", leave, true);
  }, [dirty, pendingLogo]);
  useEffect(() => {
    if (initial.plan === saved.plan || busy) return;
    // A plan change in another tab must not erase local copy or pending images.
    if (dirty) {
      const choice = pendingTemplate.current;
      const next = choice && initial.templates.some(t => t.id === choice) ? choice : initial.draft.template;
      setSaved({ ...initial, revision:saved.revision });
      if (next !== draft.template) setDraft({ ...draft, template: next });
    } else {
      setSaved(initial);
      setDraft(initial.draft);
    }
  }, [initial, saved, dirty, draft, busy]);
  const bg = branding.backgroundColor || template.backgroundColor;
  const ink = branding.textColor || template.textColor;
  const premium=saved.plan==="premium";
  const identity=useData<Brand>("/branding",undefined,premium);
  const website = { ...draft, template, identity:premium?identity.data:undefined, features:{premiumTools:premium,whatsappOrdering:!!store.whatsapp} };

  const resolve = destinationResolver(products, website);
  const missingLink = [hero.buttonLink,announcement.link,...draft.homepage.promotionalBanners.map(b=>b.buttonLink)]
    .some(link=>link && !resolve(link));
  const selectedProducts = [draft.homepage.spotlightId,...draft.homepage.featuredProductIds];
  const missingSelection = selectedProducts.some(id=>id && !products.some(p=>p.id===id)) ||
    draft.homepage.featuredCategorySections.some(item=>!products.some(p=>p.category===item.category));
  function clearFile(key: Banner) {
    const current = files.current[key];
    if (current) URL.revokeObjectURL(current.local);
    delete files.current[key];
  }
  useEffect(() => {
    const active = new Set([draft.customShop?.image,draft.about.image,draft.seo.socialSharingImage,
      ...draft.homepage.promotionalBanners.map(b=>b.image), ...draft.homepage.featuredCategorySections.map(c=>c.image)]);
    for (const local of selections.current.keys()) {
      if (active.has(local)) continue;
      URL.revokeObjectURL(local);
      selections.current.delete(local);
    }
  },[draft]);
  useEffect(() => {
    const pending = selections.current;
    return () => {
      bannerKeys.forEach(clearFile);
      for (const local of pending.keys()) URL.revokeObjectURL(local);
    };
  }, []);
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    if (dirty || pendingLogo !== undefined) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pendingLogo]);
  function edit(changes: Partial<WebsiteDraft>) {
    setDraft(prev => ({ ...prev, ...changes }));
    setNotice(""); setError("");
  }
  function selectFile(key: Banner, file?: File) {
    clearFile(key);
    if (file) files.current[key] = { file, local: URL.createObjectURL(file) };
    edit({ hero: { ...hero, [key]: files.current[key]?.local || "" } });
  }
  async function save(publish: boolean) {
    if (busy) return;
    setError(""); setNotice("");
    setBusy(publish ? "Publishing…" : "Saving…");
    try {
      const next = structuredClone(draft);
      for (const key of bannerKeys) {
        const selected = files.current[key];
        if (selected) {
          const { url } = await uploadBanner(selected.file);
          next.hero[key] = url;
          setDraft({ ...next, hero: { ...next.hero } });
          clearFile(key);
        }
      }
      const pending = Array.from(selections.current);
      for (const [index,[local, selected]] of pending.entries()) {
        setBusy("Uploading image "+(index+1)+" of "+pending.length+"…");
        const {url}=await uploadWebsiteImage(selected.file,selected.folder);
        for (const section of [...next.homepage.promotionalBanners,...next.homepage.featuredCategorySections,next.about]) {
          if(section.image===local) section.image=url;
        }
        if(next.customShop?.image===local)next.customShop.image=url;
        if(next.seo.socialSharingImage===local) next.seo.socialSharingImage=url;
        setDraft(structuredClone(next));
      }
      setBusy(publish ? "Publishing…" : "Saving…");
      const updated = await saveWebsite(saved.revision, next, publish);
      pendingTemplate.current = undefined;
      setSaved(updated); setDraft(updated.draft);
      setNotice(publish ? "Published to your storefront" : "Draft saved privately");
      if (publish) void cache.invalidateQueries({ queryKey: ["public-store", store.slug] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the website");
      if (err instanceof ApiError && [409, 402].includes(err.status)) setConflict(true);
    } finally { setBusy(""); }
  }
  function reset() {
    if (!confirm("Use " + template.name + "'s recommended colors and fonts? Your text and images will stay.")) return;
    edit({ branding: { ...branding, primaryColor:"", secondaryColor:"",
      backgroundColor:"", textColor:"", headingFont:"", bodyFont:"" } });
  }
  return <FieldContext.Provider value={inspector.actions}><section className="sd-site space-y-5 text-slate-950">
    <PageGuide ref={guide} name="website" visit={([target, , , nextPage]) => {
      inspector.visit(target);
      if (nextPage) selectPage(nextPage);
    }}/>
    {catalogue && <CatalogueDialog guided={guide.current?.active} product={catalogue==="new"?undefined:catalogue} close={()=>manage(undefined)} refresh={refreshProducts}/>}
    <WebsiteBrand store={store} preview={setPendingLogo} disabled={!!busy}
      primary={branding.primaryColor || template.primaryColor}/>
    <div ref={toolbar} data-editor-toolbar className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 bg-background/95 px-1 py-3 backdrop-blur">
      <div><h2 className="font-body text-2xl font-semibold tracking-tight">Storefront style</h2>
        <p role="status" className="text-sm text-slate-600">{busy || (pendingLogo !== undefined && "Save or cancel your logo change before publishing") || notice || (dirty ? "Unsaved changes" :
          saved.lastPublishedAt ? "Last published " + new Date(saved.lastPublishedAt).toLocaleString() : "Editing a private draft")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <DraftPreview store={previewStore} website={website} products={products} page={page}
          selectPage={selectPage} selectSection={focusSection} beforeOpen={inspector.clear}/>
        <Button variant="outline" className="rounded-lg" disabled={!!busy || !dirty || conflict} onClick={() => save(false)}><Save/>Save draft</Button>
        <Button className="rounded-lg" disabled={!!busy || conflict || pendingLogo !== undefined} title={pendingLogo !== undefined ? "Save or cancel your logo change first" : undefined} onClick={() => save(true)}><Send/>Publish</Button>
      </div>
      {missingSelection && <button type="button" className="text-sm text-amber-900 underline" onClick={()=>focusSection("featuredProducts")}>
        A product or collection is unavailable. Review selections.
      </button>}
      {missingLink && <div role="status" className="w-full text-sm text-amber-900">
        A linked item or page is unavailable. Review the banner and slides or{" "}
        <button type="button" disabled={!!busy} className="underline" onClick={()=>edit({
          hero:{...hero,buttonLink:resolve(hero.buttonLink)},announcement:{...announcement,link:resolve(announcement.link)},
          homepage:{...draft.homepage,promotionalBanners:draft.homepage.promotionalBanners.map(b=>({...b,buttonLink:resolve(b.buttonLink)}))}
        })}>clear unavailable links</button>.
      </div>}
      {(error || conflict) && <div role="alert" className="w-full text-sm text-red-800">{error || "Reload the current settings before saving."} {conflict &&
        <button className="underline" onClick={() => { if (confirm("Discard local edits and reload?")) {
          bannerKeys.forEach(clearFile); setDraft(saved.draft); setTimeout(() => location.reload(), 0);
        } }}>Reload settings</button>}</div>}
    </div>
    <div>
      <TemplateGallery saved={saved} busy={!!busy} store={previewStore} website={website} products={products}
        apply={(id,customize)=>{
          inspector.clear();
          if (id !== draft.template) {
            pendingTemplate.current = id;
            edit({template:id});
          }
          if(customize) {
            selectPage("home");
            guide.current?.customize();
            requestAnimationFrame(()=>{
              if (!settings.current?.closest(".sd-site")?.querySelector(".swalk[data-open=true]"))
                settings.current?.scrollIntoView({block:"start"});
            });
          }
        }}/>
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <fieldset ref={settings} style={{scrollMarginTop:168}} disabled={!!busy} className={"min-w-0 space-y-4 text-sm [&_input]:rounded-lg [&_input]:bg-white [&_label]:grid [&_label]:gap-1.5 [&_select]:rounded-lg [&_select]:border [&_select]:p-2 [&_select]:bg-white [&_textarea]:rounded-lg [&_textarea]:bg-white"}>
        <div className="rounded-2xl border bg-white p-4">
          <strong className="text-base">{studio ? "Customize " + template.name : "Edit sections"}</strong>
          {studio && <div className="mt-3 rounded-xl bg-indigo-50 p-3 text-indigo-950">
            <p className="text-sm">Your products are live when saved. Publish to update the design and text.</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold text-indigo-700">
              <button type="button" onClick={() => focusSection("hero")}>Edit banner</button>
              <button type="button" onClick={() => { selectPage("products"); focusSection("Featured selection"); }}>Edit products</button>
              <button type="button" onClick={() => focusSection("pageCopy")}>Edit page text</button>
            </div>
          </div>}
          <div className="swalk-shortcuts">
            <button type="button" onClick={() => guide.current?.design()}>Guide me through this design</button>
            <button type="button" onClick={() => manage("new")}>+ Add a product here</button>
          </div>
          <p className="my-2 text-xs leading-5 text-slate-600">Use ? for tips or the eye to find a setting in your draft. Select a product in the preview to edit it.</p>
          <div className="flex flex-wrap gap-1">{Object.entries(tools).map(([key,label])=>
            <button key={key} type="button" className="rounded-lg border px-2 py-2 text-xs aria-pressed:bg-indigo-700 aria-pressed:text-white" aria-pressed={active===key} onClick={()=>focusSection(key)}>{label}</button>)}</div>

        </div>
        <PageCopy draft={draft} edit={edit} page={page} select={next=>{ inspector.clear(); selectPage(next); }} focus={focusSection}/>
        <WebsiteCopy draft={draft} edit={edit}/>
        <div data-editor="style" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between"><strong className="text-base">{template.name}</strong>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs capitalize text-indigo-800">{saved.plan} plan</span></div>
          <p className="text-xs leading-5 text-slate-600">Switch designs to keep your custom colors and fonts, or reset them to {template.name} defaults.</p>
          <div className="flex items-center justify-between border-t pt-4"><strong>Brand colors</strong>
            <button type="button" className="flex items-center gap-1 text-xs text-indigo-700" onClick={reset}><RotateCcw size={13}/>Use recommended template styling</button></div>
          <div className="grid grid-cols-2 gap-3">{(Object.keys(colorFields) as Array<keyof typeof colorFields>).map(key => {
            const value = branding[key] || template[key];
            return <Field guide={key} key={key} className="text-xs">{colorFields[key]}
              <span className="flex items-center gap-2 rounded-lg border p-2 font-mono">
                <input type="color" aria-label={colorFields[key]} className="h-7 w-8 cursor-pointer" value={value}
                  onChange={e => edit({ branding: { ...branding, [key]: e.target.value } })}/>{value.toUpperCase()}
              </span>
            </Field>;
          })}</div>
          {readable(bg,ink) !== ink && <p className="text-xs">Text contrast adjusted automatically for readability.</p>}
          <div className="grid grid-cols-2 gap-3">{(Object.keys(fonts) as Array<keyof typeof fonts>).map(key =>
            <Field guide={key} key={key} className="min-w-0 text-xs">{fonts[key]}
              <select className="min-w-0 text-sm" value={branding[key]} onChange={e => edit({ branding:{ ...branding,[key]:e.target.value } })}>
                <option value="">Default · {template[key]}</option>
                {saved.fonts.map(f => <option key={f}>{f}</option>)}
              </select>
            </Field>)}</div>
        </div>
        <div data-editor="hero" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <strong className="block text-base">Homepage banner</strong>
          <Field guide="hero.enabled" className="!flex items-center"><input type="checkbox" checked={hero.enabled}
            onChange={e => edit({hero:{...hero,enabled:e.target.checked}})}/>Show banner</Field>
          <Field guide="hero.heading">Headline<Input maxLength={150} placeholder="The latest collection" value={hero.heading}
            onChange={e => edit({hero:{...hero,heading:e.target.value}})}/></Field>
          <Field guide="hero.subheading">Description<Textarea maxLength={500} value={hero.subheading} onChange={e => edit({hero:{...hero,subheading:e.target.value}})}/></Field>
          <Field guide="hero.alt">Banner image description<Input maxLength={180} value={hero.alt || ""} onChange={e=>edit({hero:{...hero,alt:e.target.value}})}/></Field>
          <Field guide="hero.buttonText">Button text<Input maxLength={60} placeholder="Shop all products" value={hero.buttonText}
            onChange={e => edit({hero:{...hero,buttonText:e.target.value}})}/></Field>
          <Field guide="hero.buttonLink" data-help="hero-button">Button destination<select value={hero.buttonLink} onChange={e => edit({hero:{...hero,buttonLink:e.target.value}})}>
            <option value="">All products</option>
            {about.enabled && <option value="/about">About</option>}
            {contact.enabled && <option value="/contact">Contact</option>}
            {draft.faq.enabled && <option value="/faq">FAQ</option>}
            {hero.buttonLink.startsWith("/products/") && !products.some(p=>hero.buttonLink==="/products/"+p.id) && <option value={hero.buttonLink}>Unavailable product</option>}
            {hero.buttonLink.startsWith("/products?") && !products.some(p=>hero.buttonLink==="/products?category="+encodeURIComponent(p.category)) && <option value={hero.buttonLink}>Unavailable category</option>}
            {products.map(p => <option key={p.id} value={"/products/"+p.id}>{p.name}</option>)}
            {[...new Set(products.map(p=>p.category))].map(c => <option key={c} value={"/products?category="+encodeURIComponent(c)}>Category · {c}</option>)}
          </select></Field>
          <Field guide="hero.textAlignment">Text alignment<select value={hero.textAlignment} onChange={e => edit({hero:{...hero,textAlignment:e.target.value as typeof hero.textAlignment}})}>
            {["left","center","right"].map(x=><option key={x}>{x}</option>)}</select></Field>
          {bannerKeys.map(key => <div key={key} className="space-y-2">
            <Field guide={`hero.${key}`} data-help={key === "desktopImage" ? "desktop-banner" : "mobile-banner"}>{images[key]}<Input type="file" accept="image/png,image/jpeg,image/webp"
              onChange={e => { const file=e.target.files?.[0]; if(file) selectFile(key,file); e.target.value=""; }}/></Field>
            {hero[key] && <div className="flex items-center gap-3"><img className="h-14 w-20 rounded object-cover" src={hero[key]} alt={images[key]}/>
              <button type="button" className="underline" onClick={() => selectFile(key)}>Remove image</button></div>}
          </div>)}
          <p className="text-xs text-slate-600">PNG, JPEG or WebP up to 5 MB. Leave both empty to use a product photo.</p>
          <Field guide="announcement.text" data-help="announcement">Announcement<Input maxLength={200} value={announcement.text} placeholder="Optional message above the header"
            onChange={e => edit({announcement:{...announcement,text:e.target.value,enabled:!!e.target.value.trim()}})}/></Field>
          {announcement.text && <>
            <Field guide="announcement.enabled" className="!flex items-center"><input type="checkbox" checked={announcement.enabled}
              onChange={e => edit({announcement:{...announcement,enabled:e.target.checked}})}/>Show announcement</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field guide="announcement.backgroundColor">Bar color<input type="color" value={announcement.backgroundColor || branding.primaryColor || template.primaryColor}
                onChange={e=>edit({announcement:{...announcement,backgroundColor:e.target.value}})}/></Field>
              <Field guide="announcement.textColor">Message color<input type="color" value={announcement.textColor || "#ffffff"}
                onChange={e=>edit({announcement:{...announcement,textColor:e.target.value}})}/></Field>
            </div>
            <button type="button" className="text-xs underline" onClick={()=>edit({announcement:{...announcement,backgroundColor:"",textColor:""}})}>Use theme colors</button>
          </>}
        </div>
        <details data-editor="about" className="group space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <summary className="flex cursor-pointer items-center justify-between text-base font-semibold">About & contact<ChevronDown size={16} className="group-open:rotate-180"/></summary>
          <Field guide="about.heading" data-help="about">About heading<Input maxLength={150} value={about.heading} onChange={e => edit({about:{...about,heading:e.target.value}})}/></Field>
          <Field guide="about.description">About your store<Textarea placeholder="How did your store begin? What makes your products special?" maxLength={2000} value={about.description} onChange={e => edit({about:{...about,description:e.target.value}})}/></Field>
          <Field guide="about.enabled" className="!flex items-center"><input type="checkbox" checked={about.enabled} onChange={e => edit({about:{...about,enabled:e.target.checked}})}/>Show About page</Field>
          <Field guide="contact.email" data-help="contact">Public email<Input type="email" placeholder="support@example.com" value={contact.email} onChange={e => edit({contact:{...contact,email:e.target.value}})}/></Field>
          <Field guide="contact.phone">Public phone<Input type="tel" value={contact.phone} onChange={e => edit({contact:{...contact,phone:e.target.value}})}/></Field>
          <Field guide="contact.address">Business address<Textarea maxLength={600} value={contact.address} onChange={e => edit({contact:{...contact,address:e.target.value}})}/></Field>
          <Field guide="contact.enabled" className="!flex items-center"><input type="checkbox" checked={contact.enabled} onChange={e => edit({contact:{...contact,enabled:e.target.checked}})}/>Show Contact page</Field>
        </details>
        <Collection draft={draft} edit={edit} products={products} manage={manage} premium={premium} upload={file=>{
          const local=URL.createObjectURL(file);
          selections.current.set(local,{file,folder:"about"});
          return local;
        }}/>
        <StoreSections manage={p=>manage(p??"new")} draft={draft} edit={edit} products={products} upload={(file,folder,done)=>{
          if (busy) return;
          const local=URL.createObjectURL(file);
          selections.current.set(local,{file,folder});
          done(local);
        }}/>
      </fieldset>
      <div ref={inspector.panel} className={inspector.quick ? "fe-quick" :
          "hidden lg:block fe-pane min-w-0 self-start lg:sticky lg:top-24"}
        role={inspector.quick ? "dialog" : undefined} aria-modal={inspector.quick || undefined}
        aria-label={inspector.quick ? "Quick preview" : undefined}>
        <Preview inspector={inspector} page={inspector.active?.page || page} selectPage={next=>{inspector.clear();selectPage(next);}} selectSection={focusSection} store={previewStore} website={website} products={products}/>
      </div>
    </div>
  </section></FieldContext.Provider>;
}

export default function SellerWebsitePage() {
  const { store } = useOutletContext<{ store: StoreSettings }>();
  const website = useSellerData("website", getSellerWebsite);
  const products = useSellerData("products", sellerProducts);
  if ((!website.data && website.isError) || (!products.data && products.isError)) return <><PageGuide name="website"/><p role="alert">Unable to load your website. <Button onClick={() => { void website.refetch(); void products.refetch(); }}>Retry</Button></p></>;
  if (!website.data || !products.data) return <p role="status">Loading storefront style…</p>;
  return <Editor initial={website.data} store={store} products={products.data}/>;
}
