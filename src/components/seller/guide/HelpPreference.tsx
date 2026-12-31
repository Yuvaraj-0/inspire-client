import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { request } from "@/services/api";
import { Switch } from "@/components/ui/switch";
import "./assistant.css";

const endpoint = "/api/seller/preferences";
type Preference = { helpBot: boolean };
const HelpContext = createContext({
  enabled: true, pending: false, saving: false, error: "", notice: "",
  change: (_value: boolean) => {}, retry: () => {},
});

export const useSellerHelp = () => useContext(HelpContext);

export function SellerHelpProvider({children}: {children: ReactNode}) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = ["seller", user?.id, "preferences"];
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const prefs = useQuery({
    queryKey: key, enabled: Boolean(user), retry: 1, gcTime: 0,
    refetchOnWindowFocus: "always", refetchOnReconnect: "always",
    refetchInterval: 60000,
    queryFn: ({signal}) => request<Preference>(endpoint, {signal, cache:"no-store"}),
  });
  const { refetch } = prefs;
  useEffect(() => {
    const refresh = () => { if (!saving) void refetch(); };
    window.addEventListener("seller-resume", refresh);
    return () => window.removeEventListener("seller-resume", refresh);
  }, [refetch, saving]);
  async function change(helpBot: boolean) {
    if (saving) return;
    setSaving(true);
    setNotice("");
    try {
      await cache.cancelQueries({queryKey:key});
      const saved = await request<Preference>(endpoint, {method:"PUT",body:JSON.stringify({helpBot})});
      await cache.cancelQueries({queryKey:key});
      cache.setQueryData(key, saved);
    } catch {
      setNotice("Couldn’t save your preference. Check your connection and try again.");
    } finally { setSaving(false); }
  }
  return <HelpContext.Provider value={{
    enabled: prefs.data?.helpBot ?? !prefs.isPending, saving,
    pending:prefs.isPending, change, notice,
    error: prefs.isError && !prefs.data ? "Couldn’t load your assistant setting." : "",
    retry: () => void prefs.refetch(),
  }}>{children}</HelpContext.Provider>;
}

export function SellerHelpSetting() {
  const { enabled, change, pending, saving, error, notice, retry } = useSellerHelp();
  return <section className="sd-panel seller-assistant-pref" data-help="assistant">
    <div className="assistant-icon"><Bot size={23} aria-hidden /></div>
    <div>
      <h3><label htmlFor="seller-assistant">Seller assistant</label></h3>
      <p id="assistant-hint">Show the help bot on every dashboard page, on all your devices. You can still use page guides when it’s off.</p>
      {error && <p role="alert">{error} <button type="button" className="underline" onClick={retry}>Retry</button></p>}
      {notice && <p role="alert">{notice}</p>}
    </div>
    <div className="assistant-switch">
      <Switch id="seller-assistant" aria-label="Seller assistant" aria-describedby="assistant-hint"
        checked={enabled} onCheckedChange={change} disabled={pending || saving || !!error} />
      <small role="status">{pending ? "Loading…" : saving ? "Saving…" : error ? "—" : enabled ? "On" : "Off"}</small>
    </div>
  </section>;
}
