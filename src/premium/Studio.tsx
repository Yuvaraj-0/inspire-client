import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Sparkles } from "lucide-react";
import { useSellerData } from "@/components/seller/sellerData";
import { getBilling, sellerProducts } from "@/services/api";
import { useAction, useData } from "./api";
const blank = {
  tool: "Product",
  name: "",
  category: "",
  material: "",
  color: "",
  size: "",
  features: "",
  audience: "",
  tone: "Warm",
  language: "English",
  prompt: "",
  version: 0,
};
type Draft = { _id: string; tool: string; output: string; createdAt: string };
export function GenerateButton({ apply }: { apply: (text: string) => void }) {
  const q = useSellerData("billing", getBilling);
  const { send, busy } = useAction();
  const [preview, set] = useState("");
  if (!q.data?.features.premiumTools || !q.data.developmentSwitching) return null;
  return (
    <div className="px-row">
      <button
        className="sd-link"
        type="button"
        disabled={busy}
        onClick={async (e) => {
          const data = new FormData(e.currentTarget.form!);
          const r = await send<Draft>(
            "/ai",
            {
              ...blank,
              name: String(data.get("name") || ""),
              category: String(data.get("category") || ""),
              prompt: String(data.get("description") || "").slice(0, 500),
            },
            "POST",
            "Draft ready",
          );
          if (r) set(r.output);
        }}
      >
        <Sparkles size={16} />
        Generate with AI
      </button>
      {preview && (
        <div className="px-box">
          <b>AI preview mode — Sample output</b>
          <textarea value={preview} onChange={(e) => set(e.target.value)} />
          <button
            type="button"
            onClick={() => {
              apply(preview);
              set("");
            }}
          >
            Use description
          </button>
        </div>
      )}
    </div>
  );
}
export default function Studio() {
  const q = useData<{ limit: number; used: number; preview: boolean; enabled:boolean; rows: Draft[] }>("/ai");
  const { send, busy } = useAction();
  const [form, set] = useState(blank),
    [result, write] = useState(""),
    [product, select] = useState("");
  const { user } = useAuth();
  const navigate = useNavigate();
  const products = useSellerData("products", sellerProducts).data || [];
  if (!q.data) return <p>{q.error?.message || "Opening studio…"}</p>;
  return (
    <>
      <div className="px-row">
        <b>{q.data.preview ? "AI preview mode — Sample output" : q.data.enabled?"AI writing tools · Keep personal data out of prompts":"AI provider unavailable"}</b>
        <span>
          {q.data.used} / {q.data.limit} today · UTC
        </span>
      </div>
      <div className="px-grid">
        {["Product", "Marketing", "Store", "SEO", "Insights"].map((tool, i) => (
          <button
            className={tool === form.tool ? "primary" : ""}
            key={tool}
            onClick={() => set({ ...form, tool })}
          >
            <Sparkles size={15} />
            {["Product copy", "Marketing", "Store content", "SEO assistant", "Sales insights"][i]}
          </button>
        ))}
      </div>
      <div className="px-charts">
        <form
          className="px-box"
          onSubmit={async (e) => {
            e.preventDefault();
            const row = await send<Draft>("/ai", form, "POST", "Draft ready");
            if (row) {
              write(row.output);
              set({ ...form, version: form.version + 1 });
            }
          }}
        >
          <h3>{form.tool} brief</h3>
          <div className="px-grid">
            {form.tool !== "Insights" &&
              (["name", "category", "material", "color", "size", "features", "audience"] as const).map((k) => (
                <label key={k}>
                  {k}
                  <input maxLength={120} value={form[k]} onChange={(e) => set({ ...form, [k]: e.target.value })} />
                </label>
              ))}
            <label>
              Language
              <select value={form.language} onChange={(e) => set({ ...form, language: e.target.value })}>
                <option>English</option>
                <option>Tamil</option>
              </select>
            </label>
            <label>
              Tone
              <select value={form.tone} onChange={(e) => set({ ...form, tone: e.target.value })}>
                <option>Warm</option>
                <option>Elegant</option>
                <option>Bold</option>
              </select>
            </label>
          </div>
          {form.tool === "Insights" ? (
            <p>Based on this store’s last 30 days.</p>
          ) : (
            <label>
              Prompt
              <textarea
                maxLength={500}
                value={form.prompt}
                onChange={(e) => set({ ...form, prompt: e.target.value })}
              />
            </label>
          )}
          <button className="primary" disabled={busy || !q.data.enabled || q.data.used >= q.data.limit}>
            {busy ? "Preparing…" : result ? "Regenerate" : "Generate draft"}
          </button>
        </form>
        <section className="px-box">
          <h3>Review and edit</h3>
          <textarea
            rows={12}
            aria-label="Result"
            placeholder="Your editable draft will appear here."
            value={result}
            onChange={(e) => write(e.target.value)}
          />
          <p>Review text before saving. Campaigns use the first 700 characters.</p>
          <div className="px-row">
            <button
              disabled={!result}
              onClick={() =>
                navigator.clipboard
                  .writeText(result)
                  .then(() => toast.success("Copied"))
                  .catch(() => toast.error("Copy manually"))
              }
            >
              Copy
            </button>
            <button
              disabled={!result}
              onClick={() => {
                sessionStorage.setItem("campaign-copy:" + user?.id, result);
                navigate("/dashboard/marketing/campaigns");
              }}
            >
              Apply to campaign draft
            </button>
          </div>
          <select aria-label="Apply to product" value={product} onChange={(e) => select(e.target.value)}>
            <option value="">Select a product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            disabled={!product || !result}
            onClick={() => {
              sessionStorage.setItem("description:" + product, result);
              navigate("/dashboard/products?edit=" + product);
            }}
          >
            Apply to product draft
          </button>
        </section>
      </div>
      <h3>Generation history</h3>
      {q.data.rows.map((r) => (
        <button key={r._id} onClick={() => write(r.output)}>
          {r.tool} · {new Date(r.createdAt).toLocaleString()} · {r.output.slice(0, 45)}
        </button>
      ))}
    </>
  );
}
