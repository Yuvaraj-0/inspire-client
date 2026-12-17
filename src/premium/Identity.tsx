import { useEffect, useState } from "react";
import { Navigate, Link, useParams, useOutletContext } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { photo } from "./photo";
import { request, type StoreSettings } from "@/services/api";
import { useAction, useData } from "./api";
import { domainInput, storeUrl } from "@/lib/domain";
export function MappedDomain() {
  const { host = location.hostname } = useParams();
  const q = useQuery({
    queryKey: ["domain", host],
    queryFn: () => request<{ slug: string }>("/api/domains/resolve/" + encodeURIComponent(host)),
    retry: false,
  });
  return q.data ? (
    <Navigate replace to={"/s/" + q.data.slug} />
  ) : (
    <p className="p-12">{q.error?.message || "Checking domain…"}</p>
  );
}
type Mapping = {
  host: string; challenge: string; status: string; simulation: boolean; verified: boolean; managed: boolean;
  dns?: { addresses: string[]; cname?: string; verification: { name: string; value: string }[] };
};

export function PausedDomain() {
  const {store} = useOutletContext<{store: StoreSettings}>();
  const q = useQuery({ queryKey: ["domain-settings", store.slug],
    queryFn: () => request<{mapping: Mapping | null}>("/api/store/domain"), gcTime: 0 });
  if (!q.data?.mapping) return null;
  return <div><p>{q.data.mapping.host} is paused. Restore Premium to use it again.</p>
    <button onClick={async () => {
      if (!confirm("Remove this domain and its hosting connection?")) return;
      try { await request("/api/store/domain", { method: "DELETE" }); await q.refetch(); }
      catch { toast.error("Could not disconnect. Retry or contact support."); }
    }}>Disconnect domain</button>
  </div>;
}

function DnsRecord({ type, host, value }: { type: string; host: string; value: string }) {
  return <div className="px-dns">
    <strong>{type}</strong><code>{host}</code><code>{value}</code>
    <button type="button" onClick={() => navigator.clipboard.writeText(value)
      .then(() => toast.success("Copied")).catch(() => toast.error("Copy the value manually"))}>Copy {type} value</button>
  </div>;
}

export function Domain() {
  const { store } = useOutletContext<{ store: StoreSettings }>();
  const cache = useQueryClient();
  const q = useData<{ demo: string | null; mapping: Mapping | null }>("/domain");
  const { busy, send } = useAction();
  const m = q.data?.mapping;
  const connected = m?.status === "Connected";
  const [hostInput, setHostInput] = useState("");
  const hostname = domainInput(hostInput);
  const refresh = () => cache.invalidateQueries({ predicate: q => q.queryKey[0] === "seller" && q.queryKey[2] === "store" });
  if (q.error) return <button onClick={() => void q.refetch()}>Retry loading your domain</button>;
  if (!q.data) return <p>Loading domain…</p>;
  return (
    <section className="px-box">
      <div className="px-row"><h3>{m?.host || "Bring your own domain"}</h3>
        {m && <span className="px-badge">{m.status}</span>}</div>
      <p>Customers can browse products and check out as guests at your own address. Sign-in and account pages use the secure platform site.</p>
      {connected && !m?.simulation
        ? <p role="status">Your store is live at <a href={"https://" + m.host} target="_blank" rel="noreferrer">https://{m.host}</a></p>
        : <p>Current store link · <a href={storeUrl(store)} target="_blank" rel="noreferrer">{storeUrl(store)}</a></p>}
      {m ? <>
        {m.simulation ? <p>Simulated DNS and SSL for local testing only.</p> : <>
          <b>1. {m.verified ? "Keep your ownership record" : "Prove ownership"}</b>
          <p>At your DNS provider, add this TXT record and keep it in place. Use the full name below or omit your domain if your provider adds it automatically.</p>
          <DnsRecord type="TXT" host={"_inspire." + m.host} value={m.challenge}/>
          <b>2. Route traffic and enable HTTPS</b>
          {!m.managed ? <p>Ask platform support to attach this hostname to the storefront project, provide the DNS target and enable HTTPS.</p>
            : !m.dns ? <p>Check verification to request the hosting records after the TXT record is visible.</p> :
            <>
              {m.dns.verification.map(v => <DnsRecord key={v.name} type="TXT" host={v.name} value={v.value}/>)}
              <p>Use A records for a root domain or a CNAME for a subdomain. Choose one method for this address.</p>
              {m.dns.addresses.map(ip => <DnsRecord key={ip} type="A" host={m.host} value={ip}/>)}
              {m.dns.cname && <DnsRecord type="CNAME" host={m.host} value={m.dns.cname}/>}
              <p>Check again after DNS updates. HTTPS certificates can take a few minutes to activate.</p>
            </>}
        </>}
        <div className="px-row">
          <button className="primary" disabled={busy} onClick={async () => {
            await send("/domain/check", {}, "POST", m.simulation ? "Verified" : "Domain status updated");
            await Promise.all([q.refetch(), refresh()]);
          }}>{busy ? "Checking…" : m.simulation ? "Simulate verification" : "Check verification"}</button>
          {connected && m.simulation && <Link to={"/domain/" + m.host}>Open mapped store</Link>}
          <button disabled={busy} onClick={async () => {
            if (confirm("Disconnect this address? Your default store link will still work.")) {
              await send("/domain", {}, "DELETE", "Disconnected"); await refresh();
            }
          }}>Disconnect</button>
        </div>
      </> : (
        <form className="px-box" onSubmit={e => {
          e.preventDefault();
            if (hostname) void send("/domain", {host: hostname}, "POST", "Domain added. Verify ownership next.");
        }}>
          <p>Buy a domain from your preferred provider, then paste its address here. You can connect one address per store.</p>
          <label>Domain<input name="host" required maxLength={262} autoCapitalize="none" autoCorrect="off"
            inputMode="url" spellCheck={false} value={hostInput} onChange={e => setHostInput(e.target.value)}
            aria-describedby="domain-hint" placeholder={q.data.demo || "shop.yourdomain.com"}/></label>
          <p id="domain-hint" className="break-all">{hostname
            ? "After DNS verification, customers will see https://" + hostname + "/products"
            : "Use a domain like shop.yourdomain.com or paste its homepage URL without a page path."}</p>
          {q.data.demo && <p>Use {q.data.demo} for local DNS and SSL simulation.</p>}
          <button className="primary" disabled={busy || !hostname}>Connect domain</button>
        </form>
      )}
    </section>
  );
}
export type Brand = { hideBranding: boolean; footer: string; favicon: string };
export function Branding() {
  const q = useData<Brand>("/branding");
  const { send, busy } = useAction();
  const [draft, set] = useState<Brand>();
  const [loading, wait] = useState(false);
  const d = draft || q.data;
  return !d ? (
    <p>{q.error?.message || "Loading…"}</p>
  ) : (
    <section className="px-box">
      <label>
        <input
          type="checkbox"
          checked={d.hideBranding}
          onChange={() => set({ ...d, hideBranding: !d.hideBranding })}
        />
        Hide platform branding
      </label>
      <p>Use your store name in the browser tab. Copyright and payment disclosures stay visible.</p>
      <label>
        Footer text
        <input maxLength={250} value={d.footer} onChange={(e) => set({ ...d, footer: e.target.value })} />
      </label>
      <label>
        Favicon
        <input
          disabled={loading}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            wait(true);
            try {
              const favicon = await photo(file, 128);
              set({ ...d, favicon });
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      {d.favicon && (
        <div className="px-row">
          <img alt="Favicon" src={d.favicon} width="32" />
          <button onClick={() => set({ ...d, favicon: "" })}>Remove</button>
        </div>
      )}
      <div className="px-row">
        <button className="primary" disabled={busy || loading} onClick={() => send("/branding", d, "PUT")}>
          Save branding
        </button>
        <Link to="/dashboard/settings">Name and logo</Link>
        <Link to="/dashboard/website">Colors and fonts</Link>
      </div>
    </section>
  );
}
export function StoreIdentity({ identity, name, favicon }: { identity?: Brand; name: string; favicon: string }) {
  useEffect(() => {
    const title = document.title;
    const metadata = Array.from(
      document.querySelectorAll(
        'meta[name="description"],meta[name="author"],meta[property="og:image"],meta[name="twitter:site"],meta[name="twitter:image"]',
      ),
    ).map((node) => [node, node.getAttribute("content") || ""] as const);
    if (identity?.hideBranding) {
      document.title = name;
      for (const [node] of metadata)
        node.setAttribute("content", node.getAttribute("name") === "description" ? identity.footer || name : "");
    }
    const icon = document.createElement("link");
    icon.rel = "icon";
    icon.href = identity?.favicon || favicon;
    if (identity?.favicon || favicon) document.head.appendChild(icon);
    return () => {
      document.title = title;
      for (const [node, value] of metadata) node.setAttribute("content", value);
      icon.remove();
    };
  }, [identity, name, favicon]);
  return null;
}
