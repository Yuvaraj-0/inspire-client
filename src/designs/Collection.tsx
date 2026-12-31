import { Field } from "@/components/seller/fields/Field";
import type { ApiProduct, WebsiteDraft } from "@/services/api";
import { Locked } from "./Builder";
import type { CustomShop } from "./model";

export function Collection({
  draft,
  edit,
  products,
  manage,
  premium,
  upload,
}: {
  draft: WebsiteDraft;
  edit: (v: Partial<WebsiteDraft>) => void;
  products: ApiProduct[];
  manage: (product: ApiProduct | "new") => void;
  premium: boolean;
  upload: (file: File) => string;
}) {
  const c = draft.customShop || {
    title: "",
    instructions: "",
    steps: "",
    lead: "",
    image: "",
    productIds: [],
    enabled: false,
  };
  const set = (v: Partial<CustomShop>) => edit({ customShop: { ...c, ...v } });
  const fields = [
    ["title", "Collection title", "How customization works", "Introduce your personalized collection."],
    [
      "steps",
      "Steps, one per line",
      "Choose a product\nUpload a clear photo\nCheck your preview",
      "Explain what happens before and after checkout.",
    ],
    ["lead", "Preparation time", "Made in 3 working days", "Allow enough time to make the item."],
    [
      "instructions",
      "Contact instructions",
      "For artwork changes, contact us with your order number.",
      "Explain how buyers can ask for help.",
    ],
  ] as const;
  const eligible = products.filter(
    (p) => p.personalization && ["required", "optional"].includes(p.personalization.mode),
  );
  return (
    <details className="pd pd-collection" data-editor="personal">
      <summary>Personalized products</summary>
      {!premium ? (
        <Locked />
      ) : (
        <div className="pd-stack">
          <small>
            Save product updates live prices and questions. Save draft keeps these homepage changes private until
            you publish.
          </small>
          <div className="pd-actions">
            <button type="button" onClick={() => manage("new")}>
              + Create product
            </button>
            <select
              aria-label="Edit product or presets"
              value=""
              onChange={(e) => {
                const p = products.find((v) => v.id === e.target.value);
                if (p) manage(p);
              }}
            >
              <option value="">Edit product or presets</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <label className="pd-check">
            <input type="checkbox" checked={c.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
            Show collection on Home
          </label>
          <small>Select up to 24 products to show. Turn on Personalization in the product editor first.</small>
          {eligible.map((p) => (
            <label key={p.id} className="pd-check">
              <input
                type="checkbox"
                checked={c.productIds.includes(p.id)}
                disabled={c.productIds.length >= 24 && !c.productIds.includes(p.id)}
                onChange={(e) =>
                  set({
                    productIds: e.target.checked
                      ? [...c.productIds, p.id]
                      : c.productIds.filter((id) => id !== p.id),
                  })
                }
              />
              {p.name}
            </label>
          ))}
          {c.productIds.some((id) => !eligible.some((p) => p.id === id)) && (
            <button
              type="button"
              onClick={() => set({ productIds: c.productIds.filter((id) => eligible.some((p) => p.id === id)) })}
            >
              Clear unavailable selections
            </button>
          )}
          {fields.map(([key, title, example, help], i) => (
            <Field
              key={key}
              guide={{
                id: "customShop." + key,
                page: "home",
                title,
                example,
                help,
                selector: '[data-personal="' + key + '"]',
                missing: "Enable the collection, select a personalized item and add this text.",
              }}
            >
              {title}
              <textarea
                rows={key === "steps" ? 4 : 2}
                value={c[key]}
                maxLength={[90, 600, 100, 500][i]}
                placeholder={example}
                onChange={(e) => set({ [key]: e.target.value })}
              />
            </Field>
          ))}
          <Field
            guide={{
              id: "customShop.image",
              page: "home",
              title: "Example design",
              example: "A finished frame",
              help: "Use your own public sample. Never use a private customer upload.",
              selector: '[data-personal="image"]',
            }}
          >
            Public sample image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) set({ image: upload(file) });
                e.target.value = "";
              }}
            />
          </Field>
          {c.image && (
            <button type="button" onClick={() => set({ image: "" })}>
              Remove sample
            </button>
          )}
        </div>
      )}
    </details>
  );
}
