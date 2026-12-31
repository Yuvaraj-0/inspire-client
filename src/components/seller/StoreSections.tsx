import {ReturnSettings} from "@/returns/Settings";
import { Field } from "./fields/Field";
import { featured, collection, promotion, section, question, policy, social, type FieldInfo, type FieldKey } from "./fields/registry";
import { previewRow, updateRow } from "@/lib/previewRows";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ApiProduct, HomeSection, WebsiteDraft } from "@/services/api";
import { pages } from "@/pages/storefront/informationPages";

type Home = WebsiteDraft["homepage"];
type Upload = (
  file: File,
  folder: "banners" | "about" | "categories" | "seo",
  done: (url: string) => void,
) => void;
const sections: Record<HomeSection, string> = {
  hero: "Main banner",
  categories: "Collections",
  featuredProducts: "Featured products",
  newArrivals: "New arrivals",
  promotionalBanners: "Promotions",
  about: "About preview",
  contact: "Contact preview",
};
const visibility = {
  categories: "showCategories",
  featuredProducts: "showFeaturedProducts",
  newArrivals: "showNewArrivals",
  promotionalBanners: "showPromotionalBanners",
  about: "showAboutSection",
  contact: "showContactSection",
} as const;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details data-editor={title} className="group space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <summary className="flex cursor-pointer items-center justify-between text-base font-semibold">
        {title}
        <ChevronDown size={16} className="group-open:rotate-180" />
      </summary>
      {children}
    </details>
  );
}

export function StoreSections({
  draft,
  edit,
  products,
  upload,
  manage,
}: {
  manage: (product?: ApiProduct) => void;
  draft: WebsiteDraft;
  edit: (changes: Partial<WebsiteDraft>) => void;
  products: ApiProduct[];
  upload: Upload;
}) {
  const { homepage: h, faq, policies, about, contact, socialLinks, seo, announcement } = draft;
  const home = (patch: Partial<Home>) => edit({ homepage: { ...h, ...patch } });
  const banners = h.promotionalBanners;
  const features = h.featuredProductIds;
  const [query, search] = useState("");
  const choices = new Map(products.map((p) => [p.id, p]));
  const selected = [...new Set([...features, ...choices.keys()])].filter((id) => {
    const item = choices.get(id);
    return !item || (item.name + " " + item.category).toLowerCase().includes(query.trim().toLowerCase());
  });
  const categories = h.featuredCategorySections;
  const available = [...new Set([...products.map((p) => p.category), ...categories.map((c) => c.category)])];
  function move<T>(list: T[], i: number, d: number) {
    const next = [...list];
    next.splice(i + d, 0, ...next.splice(i, 1));
    return next;
  }
  function arrows(label: string, i: number, count: number, shift: (d: number) => void) {
    return (
      <div className="flex gap-1">
        <button
          type="button"
          className="p-2 disabled:opacity-25"
          aria-label={"Move " + label + " up"}
          disabled={!i}
          onClick={() => shift(-1)}
        >
          <ArrowUp size={16} />
        </button>
        <button
          type="button"
          className="p-2 disabled:opacity-25"
          aria-label={"Move " + label + " down"}
          disabled={i === count - 1}
          onClick={() => shift(1)}
        >
          <ArrowDown size={16} />
        </button>
      </div>
    );
  }
  function file(guide: FieldInfo|FieldKey, label: string, folder: Parameters<Upload>[1], value: string, set: (v: string) => void) {
    return (
      <div className="space-y-2">
        <Field guide={guide}>
          {label}
          <Input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = "";
              if (selected) upload(selected, folder, set);
            }}
          />
        </Field>
        {value && (
          <div className="flex items-center gap-3">
            <img src={value} alt={label} className="h-14 w-20 rounded object-cover" />
            <button type="button" className="underline" onClick={() => set("")}>
              Remove photo
            </button>
          </div>
        )}
      </div>
    );
  }
  function destination(guide: FieldInfo|FieldKey, label: string, value: string, set: (v: string) => void) {
    return (
      <Field guide={guide}>
        {label}
        <select className="min-w-0" value={value} onChange={(e) => set(e.target.value)}>
          <option value="">{label === "Message link" ? "No link" : "All products"}</option>
          {value.startsWith("/products/") && !choices.has(value.slice(10)) && (
            <option value={value}>Unavailable product</option>
          )}
          {value.startsWith("/products?") &&
            !available.includes(new URLSearchParams(value.split("?")[1]).get("category") || "") && (
              <option value={value}>Unavailable category</option>
            )}
          <option value="/products">Catalog</option>
          {products.map((p) => (
            <option key={p.id} value={"/products/" + p.id}>
              {p.name}
            </option>
          ))}
          {available.map((c) => (
            <option key={c} value={"/products?category=" + encodeURIComponent(c)}>
              {c}
            </option>
          ))}
          {about.enabled && <option value="/about">About</option>}
          {contact.enabled && <option value="/contact">Contact</option>}
          {faq.enabled && <option value="/faq">FAQs</option>}
          {pages.map(
            ([key, path, title]) =>
              policies[key].enabled && (
                <option key={key} value={"/" + path}>
                  {title}
                </option>
              ),
          )}
        </select>
      </Field>
    );
  }
  return (
    <>
      <Group title="Homepage sections">
        <p className="text-xs text-slate-600">
          The template chooses the order until you move a section. Empty sections stay hidden.
        </p>
        {h.sectionOrder.map((key, i) => (
          <div className="flex items-center justify-between" key={key}>
            <Field guide={section(key,sections[key])} className="!flex items-center">
              <input
                type="checkbox"
                checked={key === "hero" ? draft.hero.enabled : h[visibility[key]]}
                onChange={(e) =>
                  key === "hero"
                    ? edit({ hero: { ...draft.hero, enabled: e.target.checked } })
                    : home({ [visibility[key]]: e.target.checked })
                }
              />
              {sections[key]}
            </Field>
            {arrows(sections[key], i, h.sectionOrder.length, (d) =>
              home({ customOrder: true, sectionOrder: move(h.sectionOrder, i, d) }),
            )}
          </div>
        ))}
        {h.customOrder && (
          <button
            type="button"
            className="underline"
            onClick={() => home({ customOrder: false, sectionOrder: Object.keys(sections) as HomeSection[] })}
          >
            Restore template order
          </button>
        )}
      </Group>
      <Group title="Slides & promotions">
        <Field guide="autoplay" className="!flex items-center">
          <input
            type="checkbox"
            checked={h.autoplay}
            onChange={(e) => home({ autoplay: e.target.checked })}
          />
          Autoplay slides
        </Field>
        <Field guide="slideSeconds">
          Time per slide
          <select value={h.slideSeconds} onChange={(e) => home({ slideSeconds: Number(e.target.value) })}>
            {Array.from({ length: 9 }, (_, i) => (
              <option key={i} value={i + 4}>
                {i + 4} seconds
              </option>
            ))}
          </select>
        </Field>
        <p className="text-xs text-slate-600">
          The main banner appears first. Add promotions below or let your product photos fill the slideshow.
          Separate announcement messages with | to rotate them.
        </p>
        {destination("announcement.link","Message link", announcement.link, (link) =>
          edit({ announcement: { ...announcement, link } }),
        )}
        {banners.map((b, i) => {
          const change = (patch: Partial<typeof b>) =>
            home({ promotionalBanners: banners.map((v, j) => (j === i ? updateRow(v, patch) : v)) });
          return (
            <div key={previewRow(b)} className="space-y-3 border-t pt-3">
              <div className="flex items-center justify-between">
                <strong>Promotion {i + 1}</strong>
                {arrows("promotion " + (i + 1), i, banners.length, (d) =>
                  home({ promotionalBanners: move(banners, i, d) }),
                )}
              </div>
              <Field guide={promotion(b,i,"alt")}>
                Slide image description
                <Input
                  maxLength={180}
                  value={b.alt || ""}
                  onChange={(e) => change({ alt: e.target.value })}
                />
              </Field>
              {file(promotion(b,i,"image"),"Slide photo", "banners", b.image, (image) => change({ image }))}
              <Field guide={promotion(b,i,"heading")}>
                Slide title
                <Input
                  value={b.heading}
                  maxLength={150}
                  onChange={(e) => change({ heading: e.target.value })}
                />
              </Field>
              <Field guide={promotion(b,i,"description")}>
                Slide copy
                <Textarea
                  value={b.description}
                  maxLength={500}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </Field>
              <Field guide={promotion(b,i,"buttonText")}>
                Action label
                <Input
                  value={b.buttonText}
                  maxLength={60}
                  onChange={(e) => change({ buttonText: e.target.value })}
                />
              </Field>
              {destination(promotion(b,i,"buttonLink"),"Action link", b.buttonLink, (buttonLink) => change({ buttonLink }))}
              <button
                type="button"
                className="underline"
                onClick={() => home({ promotionalBanners: banners.filter((_, j) => j !== i) })}
              >
                Remove promotion
              </button>
            </div>
          );
        })}
        {banners.length < 12 && (
          <button
            type="button"
            className="font-semibold underline"
            onClick={() =>
              home({
                promotionalBanners: [
                  ...banners,
                  { image: "", heading: "", description: "", buttonText: "", buttonLink: "" },
                ],
              })
            }
          >
            Add promotion
          </button>
        )}
      </Group>
      <Group title="Featured selection">
        <p className="text-xs text-slate-600">
          Select products and categories in display order. Leave blank for automatic selection.
        </p>
        <button
          type="button"
          className="rounded-lg bg-indigo-700 px-4 py-3 text-white"
          data-help="catalog-add"
          onClick={() => manage()}
        >
          Add product
        </button>
        <p className="text-xs text-slate-600">
          Product changes go live when saved. Placement and website text change when you publish.
        </p>
        <Field guide="spotlight">
          Spotlight product
          <select value={h.spotlightId} onChange={(e) => home({ spotlightId: e.target.value })}>
            <option value="">Automatic</option>
            {h.spotlightId && !choices.has(h.spotlightId) && (
              <option value={h.spotlightId}>Unavailable product</option>
            )}
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Input
          type="search"
          aria-label="Find a product"
          placeholder="Search products and categories"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {!selected.length && (
            <p>{products.length ? "No matching products" : "Add a product to start your collection."}</p>
          )}
          {selected.map((id) => {
            const item = choices.get(id);
            const index = features.indexOf(id);
            return (
              <div key={id} className="border-b pb-2">
                <Field guide={featured(id,item?.name || "Unavailable product")} className="!flex items-center [overflow-wrap:anywhere]">
                  <input
                    type="checkbox"
                    checked={index >= 0}
                    disabled={index < 0 && features.length >= 100}
                    onChange={(e) =>
                      home({
                        featuredProductIds: e.target.checked
                          ? [...features, id]
                          : features.filter((v) => v !== id),
                      })
                    }
                  />
                  {item?.name || "Unavailable product"}
                </Field>
                <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-800">
                  {item && (
                    <button
                      type="button"
                      aria-label={"Edit product " + item.name}
                      onClick={() => manage(item)}
                    >
                      Edit product
                    </button>
                  )}
                  {index >= 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => home({ featuredProductIds: features.filter((v) => v !== id) })}
                      >
                        Remove from section
                      </button>
                      {arrows(item?.name || id, index, features.length, (d) =>
                        home({ featuredProductIds: move(features, index, d) }),
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <strong className="block" data-help="collections">Collections</strong>
        {available.map((category) => {
          const item = categories.find((c) => c.category === category);
          const change = (patch: Partial<Home["featuredCategorySections"][number]>) =>
            home({ featuredCategorySections: categories.map((c) => (c === item ? { ...c, ...patch } : c)) });
          return (
            <div key={category} className="space-y-2">
              <Field guide={collection(category,"show")} className="!flex items-center">
                <input
                  type="checkbox"
                  checked={!!item}
                  disabled={!item && categories.length >= 100}
                  onChange={(e) =>
                    home({
                      featuredCategorySections: e.target.checked
                        ? [...categories, { category, image: "", displayName: "" }]
                        : categories.filter((c) => c !== item),
                    })
                  }
                />
                {category}
                {!products.some((p) => p.category === category) && " (unavailable)"}
              </Field>
              {item && (
                <>
                  <Field guide={collection(category,"name")}>
                    Collection name
                    <Input
                      value={item.displayName}
                      maxLength={100}
                      onChange={(e) => change({ displayName: e.target.value })}
                    />
                  </Field>
                  {arrows(category, categories.indexOf(item), categories.length, (d) =>
                    home({ featuredCategorySections: move(categories, categories.indexOf(item), d) }),
                  )}
                  <Field guide={collection(category,"alt")}>
                    Collection image description
                    <Input
                      maxLength={180}
                      value={item.alt || ""}
                      onChange={(e) => change({ alt: e.target.value })}
                    />
                  </Field>
                  {file(collection(category,"image"),"Collection photo", "categories", item.image, (image) => change({ image }))}
                </>
              )}
            </div>
          );
        })}
      </Group>
      <Group title="Story & social links">
        <Field guide="about.alt">
          Story image description
          <Input
            maxLength={180}
            value={about.alt || ""}
            onChange={(e) => edit({ about: { ...about, alt: e.target.value } })}
          />
        </Field>
        {file("about.image","Story photo", "about", about.image, (image) => edit({ about: { ...about, image } }))}
        <Field guide="about.brandStory">
          Brand story
          <Textarea
            maxLength={6000}
            value={about.brandStory}
            onChange={(e) => edit({ about: { ...about, brandStory: e.target.value } })}
          />
        </Field>
        <Field guide="about.mission">
          Mission
          <Textarea
            maxLength={1000}
            value={about.mission}
            onChange={(e) => edit({ about: { ...about, mission: e.target.value } })}
          />
        </Field>
        <Field guide="contact.workingHours">
          Opening hours
          <Input
            maxLength={300}
            value={contact.workingHours}
            onChange={(e) => edit({ contact: { ...contact, workingHours: e.target.value } })}
          />
        </Field>
        <Field guide="contact.mapLink">
          Map URL
          <Input
            type="url"
            value={contact.mapLink}
            onChange={(e) => edit({ contact: { ...contact, mapLink: e.target.value } })}
          />
        </Field>
        {Object.entries(socialLinks).map(([key, url]) => (
          <Field guide={social(key)} className="capitalize" key={key}>
            {key}
            <Input
              type="url"
              placeholder="https://"
              value={url}
              onChange={(e) => edit({ socialLinks: { ...socialLinks, [key]: e.target.value } })}
            />
          </Field>
        ))}
      </Group>
      <Group title="FAQs & policies">
        <Field guide="faq.enabled" className="!flex items-center">
          <input
            type="checkbox"
            checked={faq.enabled}
            onChange={(e) => edit({ faq: { ...faq, enabled: e.target.checked } })}
          />
          Show FAQ page
        </Field>
        {faq.items.map((item, i) => {
          const update = (patch: Partial<typeof item>) =>
            edit({ faq: { ...faq, items: faq.items.map((v, j) => (i === j ? updateRow(v, patch) : v)) } });
          return (
            <div key={previewRow(item)} className="space-y-2">
              <Field guide={question(item,i,"question")}>
                Question
                <Input
                  maxLength={250}
                  value={item.question}
                  onChange={(e) => update({ question: e.target.value })}
                />
              </Field>
              <Field guide={question(item,i,"answer")}>
                Answer
                <Textarea
                  maxLength={2000}
                  value={item.answer}
                  onChange={(e) => update({ answer: e.target.value })}
                />
              </Field>
              <button
                type="button"
                className="underline"
                onClick={() => edit({ faq: { ...faq, items: faq.items.filter((_, j) => j !== i) } })}
              >
                Remove question
              </button>
            </div>
          );
        })}
        {faq.items.length < 50 && (
          <button
            type="button"
            className="underline"
            onClick={() => edit({ faq: { ...faq, items: [...faq.items, { question: "", answer: "" }] } })}
          >
            Add question
          </button>
        )}
        {pages.map(([key, path, title]) => {
          const page = policies[key];
          const change = (patch: Partial<typeof page>) =>
            edit({ policies: { ...policies, [key]: { ...page, ...patch } } });
          return (
            <div key={key} data-help={path} className="space-y-2 border-t pt-3">
              <Field guide={policy(path,"enabled")} className="!flex items-center">
                <input
                  type="checkbox"
                  checked={page.enabled}
                  onChange={(e) => change({ enabled: e.target.checked })}
                />
                {title}
              </Field>
              {key==="returnPolicy" && draft.returns && (page.enabled||draft.returns.configured) && <ReturnSettings policy={draft.returns} onChange={returns=>edit({returns})}/>}
              {page.enabled && (
                <>
                  <Field guide={policy(path,"heading")}>
                    Page title
                    <Input
                      value={page.heading}
                      maxLength={150}
                      onChange={(e) => change({ heading: e.target.value })}
                    />
                  </Field>
                  <Field guide={policy(path,"content")}>
                    Page content
                    <Textarea
                      value={page.content}
                      maxLength={12000}
                      onChange={(e) => change({ content: e.target.value })}
                    />
                  </Field>
                </>
              )}
            </div>
          );
        })}
      </Group>
      <Group title="Search & sharing">
        <Field guide="seo.title">
          Site title
          <Input
            maxLength={100}
            value={seo.title}
            onChange={(e) => edit({ seo: { ...seo, title: e.target.value } })}
          />
        </Field>
        <Field guide="seo.description">
          Search summary
          <Textarea
            maxLength={320}
            value={seo.description}
            onChange={(e) => edit({ seo: { ...seo, description: e.target.value } })}
          />
        </Field>
        {file("seo.socialSharingImage","Sharing photo", "seo", seo.socialSharingImage, (socialSharingImage) =>
          edit({ seo: { ...seo, socialSharingImage } }),
        )}
      </Group>
    </>
  );
}
