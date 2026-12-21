import { useEffect, useRef } from "react";
import type { ApiProduct, WebsiteDraft } from "@/services/api";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { copyFields, copyPages, isPolicyPage, type CopyKey, type CopyPage } from "@/lib/storefrontCopy";
import ProductEditor from "./ProductEditor";

const fields = {
  home: "Home link",
  products: "Products link",
  about: "About link",
  contact: "Contact link",
  featured: "Product shelf title",
  categories: "Category title",
  arrivals: "Arrivals title",
  contactHeading: "Contact invitation",
  viewAll: "Browse link",
  storyLink: "Story link",
  footer: "Footer note",
};
export function WebsiteCopy({
  draft,
  edit,
}: {
  draft: WebsiteDraft;
  edit: (v: Partial<WebsiteDraft>) => void;
}) {
  const { labels, template, accents } = draft;
  const current = accents[template];
  const change = (patch: Partial<typeof current>) =>
    edit({ accents: { ...accents, [template]: { ...current, ...patch } } });
  return (
    <details data-editor="copy" className="space-y-4 rounded-2xl border bg-white p-5">
      <summary className="cursor-pointer text-base font-semibold">Navigation & text</summary>
      <p className="text-xs text-slate-600">Leave a field blank to use the design default.</p>
      {(Object.keys(fields) as (keyof typeof fields)[]).map((key) => (
        <label key={key}>
          {fields[key]}
          <Input
            value={labels[key]}
            maxLength={key === "footer" ? 160 : 50}
            onChange={(e) => edit({ labels: { ...labels, [key]: e.target.value } })}
          />
        </label>
      ))}
      <strong className="block border-t pt-3 capitalize">{template} only</strong>
      <label>
        Banner caption
        <Input maxLength={60} value={current.caption} onChange={(e) => change({ caption: e.target.value })} />
      </label>
      <p className="text-xs text-slate-600">
        Optional details below your banner, saved separately for each design.
      </p>
      {[0, 1, 2].map((i) => (
        <label key={i}>
          Benefit {i + 1}
          <Input
            maxLength={100}
            value={current.benefits[i] || ""}
            onChange={(e) => {
              const benefits = [...current.benefits];
              while (benefits.length <= i) benefits.push("");
              benefits[i] = e.target.value;
              change({ benefits });
            }}
          />
        </label>
      ))}
    </details>
  );
}

export function PageCopy({ draft, edit, page, select, focus }: {
  draft: WebsiteDraft;
  edit: (v: Partial<WebsiteDraft>) => void;
  page: CopyPage;
  select: (page: CopyPage) => void;
  focus: (section: string) => void;
}) {
  const links = {
    home: ["hero", "Edit homepage banner"],
    products: ["Featured selection", "Manage products & collections"],
    product: ["Featured selection", "Edit individual products"],
    about: ["about", "Edit About page"],
    contact: ["about", "Edit contact information"],
    faq: ["FAQs & policies", "Edit questions & policies"],
  } as const;
  const link = isPolicyPage(page) ? ["FAQs & policies", "Edit policy title and content"] :
    page === "cart" || page === "checkout" ? null : links[page];
  return (
    <details data-editor="pageCopy" className="space-y-4 rounded-2xl border bg-white p-5">
      <summary className="cursor-pointer text-base font-semibold">Page text & buttons</summary>
      <label>
        Edit page
        <select value={page} onChange={e => select(e.target.value as CopyPage)}>
          {Object.entries(copyPages).map(([value, title]) => <option value={value} key={value}>{title}</option>)}
        </select>
      </label>
      <p className="text-xs leading-5 text-slate-600">
        {isPolicyPage(page) ? "Enable this policy in FAQs & policies to show it in your store footer." :
          "Leave blank for the template default. Some labels appear only on certain designs."}
      </p>
      {link && <button type="button" className="font-medium text-indigo-700 underline" onClick={() => focus(link[0])}>{link[1]}</button>}
      {!isPolicyPage(page) && Object.entries(copyFields[page]).map(([key, [name, hint, limit = 50]]) => {
        const Field = limit > 50 ? Textarea : Input;
        return <label key={key}>
          {name}
          <Field maxLength={limit} placeholder={hint} value={draft.labels[key as CopyKey] ?? ""}
            onChange={e => edit({ labels: { ...draft.labels, [key]: e.target.value } })}/>
        </label>;
      })}
    </details>
  );
}

export function CatalogueDialog({
  product,
  close,
  refresh,
}: {
  product?: ApiProduct;
  close: () => void;
  refresh: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label={product ? "Edit catalogue product" : "New catalogue product"}
      ref={ref}
      className="m-auto max-h-[90dvh] w-[min(96vw,740px)] overflow-y-auto rounded-2xl bg-white p-4 backdrop:bg-slate-950/50"
      onCancel={(e) => {
        e.preventDefault();
        if (!ref.current?.querySelector("button[type=submit]:disabled")) close();
      }}
    >
      <p className="mb-4 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-950">
        Saving updates the live catalogue immediately. Your website draft stays open.
      </p>
      <ProductEditor
        product={product}
        cancel={close}
        done={() => {
          refresh();
          close();
        }}
        quotaChanged={refresh}
      />
    </dialog>
  );
}
