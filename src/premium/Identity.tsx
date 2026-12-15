import { useEffect, useState } from "react";
import { Navigate, Link, useParams, useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { photo } from "./photo";
import { request, type StoreSettings } from "@/services/api";
import { useAction, useData } from "./api";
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
export function Domain() {
  const { store } = useOutletContext<{ store: StoreSettings }>();
  const q = useData<{
    demo: string | null;
    mapping?: { host: string; challenge: string; status: string; simulation: boolean };
  }>("/domain");
  const { busy, send } = useAction();
  const m = q.data?.mapping;
  return (
    <section className="px-box">
      <h3>{m?.status || "No domain connected"}</h3>
      <Link to={"/s/" + store.slug}>Default store · /s/{store.slug}</Link>
      {q.error && <p>{q.error.message}</p>}
      {m ? (
        <>
          <p>
            {m.host} ·{" "}
            {m.simulation ? "Simulated DNS and SSL" : m.status === "Connected" ? "SSL configured" : "SSL pending"}
          </p>
          <b>Add a TXT record at _inspire.{m.host}</b>
          <code>{m.challenge}</code>
          <div className="px-row">
            <button
              onClick={() =>
                navigator.clipboard
                  .writeText(m.challenge)
                  .then(() => toast.success("Copied"))
                  .catch(() => toast.error("Select the TXT value and copy it manually"))
              }
            >
              Copy TXT value
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send("/domain/check", {}, "POST", "Verified")}
            >
              {m.simulation ? "Simulate verification" : "Check verification"}
            </button>
            {m.status === "Connected" && <Link to={"/domain/" + m.host}>Open mapped store</Link>}
            <button
              disabled={busy}
              onClick={() => confirm("Disconnect this domain?") && send("/domain", {}, "DELETE", "Disconnected")}
            >
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <form
          className="px-box"
          onSubmit={(e) => {
            e.preventDefault();
            send("/domain", Object.fromEntries(new FormData(e.currentTarget)));
          }}
        >
          {q.data?.demo && <p>Use {q.data.demo} for local DNS and SSL simulation. No domain purchase needed.</p>}
          <label>
            Domain
            <input name="host" required placeholder={q.data?.demo || "shop.yourdomain.com"} />
          </label>
          <button disabled={busy}>Connect domain</button>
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
