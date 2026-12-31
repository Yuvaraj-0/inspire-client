import { Field } from "./fields/Field";
import { benefit, navigation, pageField } from "./fields/registry";
import { useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import PageGuide, { type GuideHandle } from "./guide/PageGuide";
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
        <Field guide={navigation(key)} key={key}>
          {fields[key]}
          <Input
            value={labels[key]}
            maxLength={key === "footer" ? 160 : 50}
            onChange={(e) => edit({ labels: { ...labels, [key]: e.target.value } })}
          />
        </Field>
      ))}
      <strong className="block border-t pt-3 capitalize">{template} only</strong>
      <Field guide="caption">
        Banner caption
        <Input maxLength={60} value={current.caption} onChange={(e) => change({ caption: e.target.value })} />
      </Field>
      <p className="text-xs text-slate-600">
        Optional details below your banner, saved separately for each design.
      </p>
      {[0, 1, 2].map((i) => (
        <Field guide={benefit(i)} key={i}>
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
        </Field>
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
      <Field guide="page">
        Edit page
        <select value={page} onChange={e => select(e.target.value as CopyPage)}>
          {Object.entries(copyPages).map(([value, title]) => <option value={value} key={value}>{title}</option>)}
        </select>
      </Field>
      <p className="text-xs leading-5 text-slate-600">
        {isPolicyPage(page) ? "Enable this policy in FAQs & policies to show it in your store footer." :
          "Leave blank for the template default. Some labels appear only on certain designs."}
      </p>
      {link && <button type="button" className="font-medium text-indigo-700 underline" onClick={() => focus(link[0])}>{link[1]}</button>}
      {!isPolicyPage(page) && Object.entries(copyFields[page]).map(([key, [name, hint, limit = 50]]) => {
        const Control = limit > 50 ? Textarea : Input;
        return <Field guide={pageField(key)} key={key}>
          {name}
          <Control maxLength={limit} placeholder={hint} value={draft.labels[key as CopyKey] ?? ""}
            onChange={e => edit({ labels: { ...draft.labels, [key]: e.target.value } })}/>
        </Field>;
      })}
    </details>
  );
}

export function CatalogueDialog({
  guided, product,
  close,
  refresh,
}: {
  guided?: boolean;
  product?: ApiProduct;
  close: () => void;
  refresh: () => void;
}) {
  // Use the same dialog stack as category management and help. A native
  // modal would make those portalled controls inert behind the product form.
  const ref = useRef<HTMLDivElement>(null);
  const guide = useRef<GuideHandle>(null);
  function dismiss() {
    if (!ref.current?.querySelector("button[type=submit]:disabled")) close();
  }
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) dismiss(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50"/>
        <Dialog.Content ref={ref} data-catalog-dialog="" className="sd-dialog swalk-catalog"
          onEscapeKeyDown={event => {
            if (guide.current?.active) {
              event.preventDefault();
              guide.current.dismiss();
            }
          }}
          onPointerDownOutside={event => event.preventDefault()} onOpenAutoFocus={event => {
            event.preventDefault();
            ref.current?.focus({ preventScroll: true });
          }}>
          <Dialog.Title className="sr-only">{product ? "Edit catalogue product" : "New catalogue product"}</Dialog.Title>
          <Dialog.Description className="mb-3 rounded-lg bg-indigo-50 p-3 pr-10 text-sm text-indigo-950">
            Saving updates the live catalogue immediately. Your website draft stays open.
          </Dialog.Description>
          <Dialog.Close type="button" aria-label="Close product editor" className="absolute right-6 top-6 p-1">✕</Dialog.Close>
          <PageGuide ref={guide} name="editor" embedded continueEditor={guided}/>
          <ProductEditor
            product={product}
            cancel={close}
            done={() => {
              refresh();
              close();
            }}
            quotaChanged={refresh}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
