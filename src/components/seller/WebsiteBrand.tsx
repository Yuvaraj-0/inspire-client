import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useOutletContext } from "react-router-dom";
import { ArrowUpRight, Globe2, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { storeMonogram } from "@/components/storefront/templates/brand";
import { updateStoreLogo, uploadStoreLogo, type StoreSettings } from "@/services/api";
import StoreLogo, { type LogoDraft } from "./StoreLogo";
import "./website-brand.css";

type Props = {
  store: StoreSettings;
  primary: string;
  disabled: boolean;
  preview: (src: string | undefined) => void;
};

export function WebsiteBrand({store, primary, disabled, preview}: Props) {
  const { saved } = useOutletContext<{ saved: (value: StoreSettings) => void }>();
  const cache = useQueryClient();
  const [choice, choose] = useState<{url: string; draft: LogoDraft | null}>();
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const uploaded = useRef<{file: File; url: string}>();
  useEffect(() => {
    if (!choice) return preview(undefined);
    const objectUrl = choice.draft && URL.createObjectURL(choice.draft.file);
    preview(objectUrl || (/^https?:\/\//i.test(choice.url) ? choice.url : ""));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [choice, preview]);

  function change(url: string, draft: LogoDraft | null) {
    choose(draft || url !== store.logo ? {url, draft} : undefined);
    setNotice("");
    setError("");
    uploaded.current = undefined;
  }
  async function save() {
    if (!choice || saving || opening || disabled) return;
    setSaving(true);
    setError("");
    try {
      let url = choice.url.trim();
      if (choice.draft) {
        const file = choice.draft.file;
        if (uploaded.current?.file !== file) {
          const result = await uploadStoreLogo(file);
          uploaded.current = {file, url:result.url};
        }
        url = uploaded.current.url;
      }
      const updated = await updateStoreLogo(url);
      saved(updated);
      void cache.invalidateQueries({queryKey:["public-store", updated.slug]});
      choose(undefined);
      uploaded.current = undefined;
      setNotice(url ? "Store logo updated" : "Store monogram restored");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the logo. Please retry.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="sw-brand" aria-label="Store identity">
      <fieldset disabled={saving || disabled}>
        <StoreLogo website={{name:store.name, monogram:storeMonogram(store.name,primary)}}
          url={choice?.url ?? store.logo} draft={choice?.draft || null}
          change={change} loading={opening} onLoading={setOpening} />
        {choice && <div className="sw-logo-save">
          <span>Saving the logo updates your live store and every template.</span>
          <Button type="button" variant="ghost" size="sm" onClick={()=>change(store.logo,null)}>Cancel</Button>
          <Button type="button" size="sm" disabled={opening} onClick={save}>
            {saving ? "Saving logo…" : "Save logo"}
          </Button>
        </div>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </fieldset>
      <nav aria-label="Website settings">
        <Link to="/dashboard/settings" target="_blank" rel="noreferrer"><Settings2/>Store settings<ArrowUpRight/></Link>
        {store.canConnectDomain && <Link to="/dashboard/settings/domain" target="_blank" rel="noreferrer"><Globe2/>Custom domain<ArrowUpRight/></Link>}
        <Link to="/dashboard/website/branding" target="_blank" rel="noreferrer">Favicon &amp; footer · Premium<ArrowUpRight/></Link>
      </nav>
    </section>
  );
}
