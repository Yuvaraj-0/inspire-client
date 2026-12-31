import StoreLogo, { type LogoDraft } from "./StoreLogo";
import { Save } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, checkStoreSlug, saveStore, uploadStoreLogo, type StoreSettings } from "@/services/api";

interface Props {
  store: StoreSettings | null;
  onSaved: (store: StoreSettings) => void;
  onCancel: () => void;
}

export default function StoreForm({ store, onSaved, onCancel }: Props) {
  const [fields, setFields] = useState<StoreSettings>({
    name: store?.name ?? "", slug: store?.slug ?? "",
    whatsapp: store?.whatsapp ?? "", logo: store?.logo ?? "",
  });
  const [check, setCheck] = useState({ slug: "", available: false, message: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<LogoDraft | null>(null);
  const [opening, setOpening] = useState(false);
  const uploaded = useRef<{ file: File; url: string }>();
  const slug = fields.slug.trim().toLowerCase();

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const { available } = await checkStoreSlug(slug, controller.signal);
        if (!controller.signal.aborted) {
          setCheck({ slug, available, message: available ? "Store URL is available" : "Store URL is already taken" });
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          // If the lookup is unavailable, the save endpoint still enforces uniqueness.
          const invalid = err instanceof ApiError && err.status === 400;
          setCheck({ slug, available: !invalid, message: invalid ? err.message : "Availability will be checked when you save." });
        }
      }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [slug]);

  function change(key: keyof StoreSettings, value: string) {
    setFields(previous => ({ ...previous, [key]: value }));
    if (key === "slug" && value.trim().toLowerCase() !== slug) {
      setCheck({ slug: "", available: false, message: "" });
    }
    setError("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || opening || !slug || check.slug !== slug || !check.available) return;
    setSaving(true);
    setError("");
    try {
      let logo = fields.logo;
      if (draft) {
        // A slug conflict after upload should not upload the same crop a second time.
        if (uploaded.current?.file !== draft.file) {
          const result = await uploadStoreLogo(draft.file);
          uploaded.current = { file: draft.file, url: result.url };
        }
        logo = uploaded.current.url;
      }
      const saved = await saveStore({ ...fields, slug, logo }, !!store);
      setFields({ name: saved.name, slug: saved.slug, logo: saved.logo, whatsapp: saved.whatsapp });
      setDraft(null);
      uploaded.current = undefined;
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save store settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <fieldset disabled={saving} className="min-w-0 space-y-4">
        <label data-help="store-name" className="block space-y-1"><span>Store name</span>
          <Input required maxLength={100} value={fields.name} onChange={e => change("name", e.target.value)} />
        </label>
        <label data-help="slug" className="block space-y-1"><span>Store slug</span>
          <Input required autoCapitalize="none" spellCheck={false} aria-describedby="slug-help" value={fields.slug} onChange={e => change("slug", e.target.value)} />
        </label>
        <div id="slug-help" className="text-xs text-slate-600 break-all">
          {!store?.customDomain && <p>/s/{slug || "your-store"}</p>}
          <p role="status" className={check.available ? "text-emerald-700" : ""}>{slug && (slug === check.slug ? check.message : "Checking availability…")}</p>
          {store && slug !== store.slug && <p>{store.customDomain ? "Changing the slug affects old shared links. Your custom domain stays the same." : "Saving a new slug will change your shared store URL."}</p>}
        </div>
        <label data-help="whatsapp" className="block space-y-1"><span>WhatsApp number (optional)</span>
          <span className="block text-xs text-muted-foreground">Receive WhatsApp orders on any plan. Use an Indian mobile number or include the country code.</span>
          <Input type="tel" value={fields.whatsapp} onChange={e => change("whatsapp", e.target.value)} />
        </label>
        {store ? <StoreLogo url={fields.logo} draft={draft} loading={opening} onLoading={setOpening}
          change={(url, next) => { change("logo", url); setDraft(next); uploaded.current = undefined; }} /> :
          <label data-help="logo-url" className="block space-y-1"><span>Logo URL (optional)</span>
            <Input type="url" placeholder="https://" value={fields.logo} onChange={e => change("logo", e.target.value)} />
          </label>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button data-help="save-store" disabled={saving || opening || !fields.name.trim() || !slug || check.slug !== slug || !check.available}>
            <Save/>{saving ? "Saving…" : store ? "Save changes" : "Create store"}
          </Button>
          {store && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        </div>
      </fieldset>
    </form>
  );
}
