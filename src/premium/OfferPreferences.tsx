import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { request } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useShop } from "@/pages/storefront/Storefront";

type Channel = "email" | "whatsapp";
type Preferences = {
  subscribed: Channel[];
  verified: boolean;
  email: "off" | "live" | "preview";
  whatsapp: "off" | "live" | "preview";
};

export function OfferPreferences() {
  const { store, website } = useShop();
  const { user } = useAuth();
  const endpoint = "/api/public/" + store.slug + "/account/marketing";
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, error, refetch } = useQuery({
    queryKey: ["offer-preferences", store.id, user?.id, website.features?.premiumTools],
    queryFn: ({ signal }) => request<Preferences>(endpoint, { signal }),
    enabled: !!user,
    refetchInterval: invite ? 5000 : false,
    retry: false,
  });
  useEffect(() => {
    if (data?.subscribed.includes("whatsapp")) setInvite("");
  }, [data]);
  if (error) return <button type="button" onClick={() => void refetch()}>Reload offer preferences</button>;
  if (!data || (!data.subscribed.length && data.email === "off" && data.whatsapp === "off")) return null;
  async function change(channel: Channel, consent: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await request<{ link?: string }>(endpoint, {
        method: "PUT", body: JSON.stringify({ channel, consent }),
      });
      if (channel === "whatsapp") setInvite(result.link || "");
      await refetch();
      if (!result.link) toast.success(consent ? "Subscribed to offers" : "Offers stopped");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Please retry");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ca-panel px-shop px-offers">
      <h2>Offers from {store.name}</h2>
      <p>Choose where to receive marketing messages. You can unsubscribe anytime. Cart reminders are separate.</p>
      {(["email", "whatsapp"] as const).map(kind => {
        const checked = data.subscribed.includes(kind);
        if (!checked && data[kind] === "off") return null;
        if (!checked && kind === "email" && data.email === "live" && !data.verified)
          return <Link key={kind} to="/account-access#verify">Verify email to enable offers</Link>;
        if (kind === "whatsapp" && !checked && data.whatsapp === "live") {
          return invite ? <div key={kind}>
            <p>Send the prefilled message within 15 minutes to confirm your WhatsApp number. Reply STOP to end offers from this sender.</p>
            <a href={invite} target="_blank" rel="noreferrer">Confirm in WhatsApp</a>
            <button disabled={busy} onClick={() => change(kind, false)}>Cancel signup</button>
          </div> : <button key={kind} disabled={busy} onClick={() => change(kind, true)}>Sign up for WhatsApp offers</button>;
        }
        return <label key={kind}>
          <input type="checkbox" checked={checked} disabled={busy} onChange={() => change(kind, !checked)} />
          {kind === "email" ? "Email offers" : "WhatsApp offers"}{data[kind] === "preview" && " (preview only)"}
        </label>;
      })}
    </section>
  );
}
