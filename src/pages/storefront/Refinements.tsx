import { displayLimit } from "./catalog";
import { useState, type ReactNode } from "react";
import { Grid2X2, Grid3X3, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import type { ApiProduct, PublicWebsite } from "@/services/api";
import { useDesign } from "@/components/storefront/templates/types";
import { Panel } from "@/components/storefront/templates/Primitives";

const labels = {
  size: "Size",
  color: "Color",
  min: "From ₹",
  max: "Up to ₹",
  stock: "In stock",
  rating: "Minimum stars",
};
export function Refinements({
  products,
  ratings,
  children,
  count,
}: {
  products: ApiProduct[];
  ratings?: PublicWebsite["ratings"];
  children: ReactNode;
  count: number;
}) {
  const [params, set] = useSearchParams();
  const [open, show] = useState(false);
  const [draft, edit] = useState(params);
  const { id } = useDesign();
  const customLayout = id === "prism" || id === "maison" || id === "nexus";
  const density = customLayout ? null : params.get("layout");
  const layout = density === "dense" || density === "roomy" ? density : undefined;
  const selected = Object.entries(labels).filter(([key]) => params.has(key));
  const options = {
    size: [...new Set(products.flatMap((p) => p.variants.flatMap((v) => v.sizes.map((s) => s.size))))],
    color: [...new Set(products.flatMap((p) => p.variants.map((v) => v.color)))],
    rating: ratings && Object.keys(ratings).length ? ["4", "3", "2", "1"] : [],
  };
  function update(key: string, value: string, apply = false) {
    const next = new URLSearchParams(apply ? params : draft);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "limit" && key !== "layout") next.delete("limit");
    if (apply) set(next, { replace: true });
    else edit(next);
  }
  const invalid = draft.has("max") && Number(draft.get("min")) > Number(draft.get("max"));
  return (
    <div className="sf-results" data-density={layout}>
      <div className="sf-refine">
        <button
          onClick={() => {
            edit(params);
            show(true);
          }}
        >
          <SlidersHorizontal size={17} />
          Refine{selected.length ? " (" + selected.length + ")" : ""}
        </button>
        {!customLayout && (
          <div>
            {["roomy", "dense"].map((key, i) => (
              <button
                key={key}
                aria-label={i ? "Compact grid" : "Large grid"}
                aria-pressed={layout === key}
                onClick={() => update("layout", layout === key ? "" : key, true)}
              >
                {i ? <Grid3X3 size={17} /> : <Grid2X2 size={17} />}
              </button>
            ))}
          </div>
        )}
      </div>
      {!!selected.length && (
        <div className="sf-chips">
          {selected.map(([key, label]) => (
            <button key={key} onClick={() => update(key, "", true)}>
              {label} {key !== "stock" && params.get(key)} ×
            </button>
          ))}
          <button onClick={() => set({})}>Clear all</button>
        </div>
      )}
      {open && (
        <Panel title="Refine products" kind="refine" close={() => show(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!invalid) {
                const next = new URLSearchParams(draft);
                next.delete("limit");
                set(next);
                show(false);
              }
            }}
          >
            {(["min", "max"] as const).map((k) => (
              <label key={k}>
                {labels[k]}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={draft.get(k) || ""}
                  onChange={(e) => update(k, e.target.value)}
                />
              </label>
            ))}
            {invalid && <p role="alert">Enter a maximum at least as high as the minimum.</p>}
            {(["size", "color", "rating"] as const).map(
              (k) =>
                options[k].length > 0 && (
                  <label key={k}>
                    {labels[k]}
                    <select value={draft.get(k) || ""} onChange={(e) => update(k, e.target.value)}>
                      <option value="">Any</option>
                      {options[k].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ),
            )}
            <label>
              <input
                type="checkbox"
                checked={draft.has("stock")}
                onChange={(e) => update("stock", e.target.checked ? "1" : "")}
              />{" "}
              In stock only
            </label>
            <button className="sf-button" disabled={invalid}>
              Apply filters
            </button>
          </form>
        </Panel>
      )}
      {children}
      {count > displayLimit(params) && (
        <button className="sf-more" onClick={() => update("limit", String(displayLimit(params) + 24), true)}>
          Load more · {displayLimit(params)} of {count}
        </button>
      )}
    </div>
  );
}
