import { useEffect, useState } from "react";
import { Link, useSearchParams, useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import { useShop, money } from "@/pages/storefront/Storefront";
import { request, type StoreSettings, type CheckoutQuote } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { authPage } from "@/lib/authDestination";
import { base, useAction, useData } from "./api";
export function Reminders() {
  const { store, root, basket, website, mergeItems } = useShop();
  const { user } = useAuth();
  const [params, change] = useSearchParams();
  const token = params.get("resume");
  const eligible = !!website.features?.premiumTools;
  const q = useData<{ consent: boolean;preview:boolean;delivery:boolean;verified:boolean }>("/recovery", store.slug, eligible && !!user);
  const { send, busy } = useAction(store.slug);
  const lines = JSON.stringify(
    basket.lines.map(({ productId, quantity, color, size,designId,designRevision }) => ({ productId, quantity, color, size,designId,designRevision })),
  );
  const active = q.data?.consent;
  const [off, set] = useState(false);
  useEffect(() => {
    if (!user || !active || !eligible || off || token || !(q.data?.preview || q.data?.delivery)) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        request(base(store.slug) + "/recovery", {
          method: "PUT",
          body: JSON.stringify({
            consent: true,
            cart: basket.requestId,
            activity: true,
            items: JSON.parse(lines),
          }),
          signal: controller.signal,
        }).catch(() => {
          if (!controller.signal.aborted) toast.error("Cart reminder could not update");
        }),
      500,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [user, active, eligible, basket.requestId, basket.lines.length, lines, off, store.slug, token, q.data?.preview, q.data?.delivery]);
  if (token && !/^[a-f0-9]{48}$/.test(token)) return <p role="alert">Invalid cart recovery link.</p>;
  if (!user)
    return token ? (
      <Link to={authPage("/signin", root + "/cart?resume=" + token)}>Sign in to restore your cart</Link>
    ) : null;
  async function stop() {
    set(true);
    try {
      await request("/api/public/" + store.slug + "/recovery", { method: "DELETE" });
      toast.success("Unsubscribed");
      if (eligible) await q.refetch();
    } catch {
      toast.error("Please retry");
    } finally {
      set(false);
    }
  }
  return (
    <div className="px-shop">
      {token && eligible && (
        <button
          disabled={busy}
          onClick={async () => {
            const result = await send<CheckoutQuote>("/restore", { token }, "POST", "Items restored");
            if (result) {
              mergeItems(
                result.items.filter(
                  (i) =>
                    !basket.lines.some(
                      (b) => b.designId===i.designId && b.productId === i.productId && b.size === i.size && b.color === i.color,
                    ),
                ),
              );
              change({});
            }
          }}
        >
          Restore saved items
        </button>
      )}
      {eligible && q.data && (q.data.preview || q.data.delivery || active) && (
        <label>
          <input
            type="checkbox"
            checked={active}
            disabled={busy || off}
            onChange={() =>
              active
                ? stop()
                : send(
                    "/recovery",
                    { consent: true, cart: basket.requestId, items: JSON.parse(lines) },
                    "PUT",
                    "Reminders enabled",
                  )
            }
          />{" "}
          Save my cart for email reminders {q.data.preview && "(preview only)"}
        </label>
      )}
      {active && q.data?.delivery && !q.data.verified &&
        <Link to="/account-access#verify">Verify your email to receive reminders</Link>}
      {!eligible && params.has("unsubscribe") && <button onClick={stop}>Unsubscribe from cart reminders</button>}
    </div>
  );
}
type Cart = {
  _id: string;
  last: string;
  state: string;
  order?: string;
  token?: string;
  message?: string;
  expires?: string;
  value: number;
  items: CheckoutQuote["items"];
};
export function Recovery() {
  const { store } = useOutletContext<{ store: StoreSettings }>();
  const q = useData<{ demo: boolean; delivery:boolean; delay: number; incentive: string; rows: Cart[] }>("/recovery");
  const { busy, send } = useAction();
  if (!q.data) return <p>{q.error?.message || "Loading…"}</p>;
  const { demo, rows, delay, incentive } = q.data;
  return (
    <>
      <section className="px-box">
        <h3>Cart reminders</h3>
        <p>Only opted-in customer carts appear here. {demo ? "Preview only. Run the simulation below." :
          q.data.delivery ? "Verified customers receive one reminder after the delay unless they order or opt out." :
          "Email is off. Ask the platform owner to enable Resend and cart recovery."}</p>
        <form
          className="px-row"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            send("/recovery", { delay: Number(data.get("delay")), incentive: data.get("incentive") }, "PUT");
          }}
        >
          <label>
            Delay in minutes
            <input name="delay" type="number" min={demo ? 0 : 10} max={43200} defaultValue={delay} required />
          </label>
          <label>
            Optional coupon
            <input name="incentive" maxLength={40} pattern={"[A-Za-z0-9_\\-]*"} defaultValue={incentive} />
          </label>
          <button disabled={busy}>Save rules</button>
          <button type="button" onClick={() => void q.refetch()}>Refresh status</button>
        </form>
        {demo && (
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              const r = await send<{ created: number }>("/recovery/preview", {}, "POST", "");
              if (r) toast.success(r.created + " new previews");
            }}
          >
            Simulate recovery job
          </button>
        )}
      </section>
      <h3>{demo?"Local preview inbox":"Reminder status"}</h3>
      {!rows.length && <p>No saved carts yet.</p>}
      {rows.map((c) => (
        <section className="px-box" key={c._id}>
          <b>
            {money(c.value)} · {c.state} · {new Date(c.last).toLocaleString()}
          </b>
          <p>{c.items.map((i) => i.name + " × " + i.quantity).join(", ")}</p>
          {c.order && <p>Order #{c.order}</p>}
          {c.message && <blockquote>{c.message}</blockquote>}
          {c.token && (
            <>
              <p>Expires {new Date(c.expires!).toLocaleString()}</p>
              <Link to={"/s/" + store.slug + "/cart?resume=" + c.token}>Customer recovery link</Link>
              <Link to={"/s/" + store.slug + "/cart?unsubscribe=1"}>Unsubscribe in cart</Link>
            </>
          )}
        </section>
      ))}
    </>
  );
}
