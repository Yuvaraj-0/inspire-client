import { useState } from "react";
import { useShop } from "@/pages/storefront/Storefront";
import { useAuth } from "@/context/AuthContext";
import { useSellerData } from "@/components/seller/sellerData";
import { sellerProducts } from "@/services/api";
import { toast } from "sonner";
import { useAction, useData, type Review } from "./api";
const stars = [1, 2, 3, 4, 5];
function Body({ r }: { r: Review }) {
  return (
    <div className="space-y-2">
      <small>
        ★ {r.rating} / 5 · Verified purchase · {new Date(r.createdAt).toLocaleDateString()}
      </small>
      <h3>{r.title}</h3>
      <p>{r.comment}</p>
      <div className="px-row">
        {r.images.map((src, i) => (
          <img key={i} src={src} alt="Purchase" width="130" />
        ))}
      </div>
      {r.sellerReply && <blockquote>Store reply · {r.sellerReply}</blockquote>}
    </div>
  );
}
import { photo } from "./photo";
export function WriteReview({ order, product }: { order: string; product: string }) {
  const { store, website } = useShop();
  const [open, set] = useState(false);
  const mine = useData<Review | null>("/mine/" + order + "/" + product, store.slug, open);
  const { send, busy } = useAction(store.slug);
  const [rating, rate] = useState(0);
  const [images, change] = useState<string[]>();
  const [processing, wait] = useState(false);
  if (!website.features?.premiumTools) return null;
  const r = mine.data;
  return (
    <div className="px-shop my-2">
      <button onClick={() => set(!open)}>{open ? "Close" : "★ Review purchase"}</button>
      {open &&
        (mine.error ? (
          <p role="alert">{mine.error.message}</p>
        ) : r === undefined ? (
          "Loading…"
        ) : (
          <form
            key={r?._id}
            className="px-box"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              if (
                await send(
                  "/reviews" + (r ? "/" + r._id : ""),
                  {
                    ...data,
                    rating: rating || r?.rating,
                    images: images ?? r?.images ?? [],
                    ...(!r && { orderId: order, productId: product }),
                  },
                  r ? "PUT" : "POST",
                  "Submitted for review",
                )
              )
                set(false);
            }}
          >
            <p>{r?.moderationStatus || "Rate your purchase"}</p>
            <div className="px-stars">
              {stars.map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={n + " stars"}
                  aria-pressed={n <= (rating || r?.rating || 0)}
                  onClick={() => rate(n)}
                >
                  ★
                </button>
              ))}
            </div>
            <input
              name="title"
              aria-label="Review title"
              placeholder="Review title"
              maxLength={120}
              required
              defaultValue={r?.title}
            />
            <textarea
              name="comment"
              aria-label="Your review"
              placeholder="Your experience"
              maxLength={1500}
              required
              defaultValue={r?.comment}
            />
            <label>
              Up to two photos
              <input
                type="file"
                multiple
                disabled={processing || busy}
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  wait(true);
                  try {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    if (!files.length) return;
                    if (files.length > 2) throw Error();
                    change(await Promise.all(files.map((file) => photo(file))));
                  } catch {
                    toast.error("Choose two small photos or fewer, up to 5 MB each");
                  } finally {
                    wait(false);
                  }
                }}
              />
            </label>
            {(images ?? r?.images)?.map((src, i) => (
              <img key={i} width="90" src={src} alt="Review" />
            ))}
            {!!(images ?? r?.images)?.length && (
              <button type="button" onClick={() => change([])}>
                Remove photos
              </button>
            )}
            <button disabled={busy || processing || !(rating || r?.rating)}>
              {r ? "Update review" : "Submit review"}
            </button>
            {r && (
              <button
                type="button"
                onClick={async () => {
                  if (
                    confirm("Delete this review?") &&
                    (await send("/reviews/" + r._id, {}, "DELETE", "Review deleted"))
                  ) {
                    set(false);
                    change([]);
                    rate(0);
                  }
                }}
              >
                Delete review
              </button>
            )}
          </form>
        ))}
    </div>
  );
}
export function Reviews({ product }: { product: string }) {
  const { store, website } = useShop();
  const { user } = useAuth();
  const [sort, order] = useState("recent"),
    [page, go] = useState(1),
    [photos, toggle] = useState(false);
  const q = useData<{ average: number; distribution: number[]; total: number; rows: Review[]; more: boolean }>(
    "/reviews/" + product + "?sort=" + sort + "&page=" + page + "&photos=" + Number(photos),
    store.slug,
    !!website.features?.premiumTools,
  );
  const { send } = useAction(store.slug);
  if (!website.features?.premiumTools) return null;
  const d = q.data;
  return (
    <section className="px-shop px-box">
      <h2>Customer reviews</h2>
      {!d ? (
        <p>{q.error?.message || "Loading…"}</p>
      ) : !d.total ? (
        <p>No ratings yet. Review a delivered purchase from your order details.</p>
      ) : (
        <>
          <h3>
            ★ {d.average.toFixed(1)} · {d.total} {d.total === 1 ? "review" : "reviews"}
          </h3>
          {d.distribution.map((n, i) => (
            <div key={i}>
              {5 - i} ★ <progress value={n} max={d.total} /> {n}
            </div>
          ))}
          <div className="px-row">
            <select
              aria-label="Review sort"
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                go(1);
              }}
            >
              <option value="recent">Most recent</option>
              <option value="high">Highest rated</option>
              <option value="low">Lowest rated</option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={photos}
                onChange={() => {
                  toggle(!photos);
                  go(1);
                }}
              />{" "}
              With photos
            </label>
          </div>
          {!d.rows.length && <p>No matching reviews.</p>}
          {d.rows.map((r) => (
            <article key={r._id}>
              <Body r={r} />
              {user && (
                <button onClick={() => send("/reviews/" + r._id + "/report", {}, "POST", "Report received")}>
                  Report
                </button>
              )}
            </article>
          ))}
          <div className="px-row">
            <button disabled={page === 1} onClick={() => go(page - 1)}>
              Previous
            </button>
            {page}
            <button disabled={!d.more} onClick={() => go(page + 1)}>
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export default function Moderate() {
  const products = useSellerData("products", sellerProducts).data || [];
  const reviews = useData<Review[]>("/reviews");
  const [product, choose] = useState(""),
    [rating, rate] = useState(""),
    [status, filter] = useState("");
  const { send, busy } = useAction();
  const rows = reviews.data || [];
  const list = rows.filter(
    (r) =>
      (!product || product === r.productId) &&
      (!rating || +rating === r.rating) &&
      (!status || (status === "reported" ? r.reported : r.moderationStatus === status)),
  );
  return (
    <>
      <div className="px-box">
        <h3>
          {rows.length} reviews · {rows.filter((r) => r.moderationStatus === "pending").length} pending
        </h3>
        <div className="px-grid">
          <select aria-label="Review product" onChange={(e) => choose(e.target.value)}>
            <option value="">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select aria-label="Stars" onChange={(e) => rate(e.target.value)}>
            <option value="">All ratings</option>
            {stars.map((n) => (
              <option value={n} key={n}>
                {n} stars
              </option>
            ))}
          </select>
          <select aria-label="Moderation" onChange={(e) => filter(e.target.value)}>
            <option value="">All statuses</option>
            {["pending", "published", "hidden", "reported"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      {!list.length && (
        <p>{reviews.error?.message || (reviews.isLoading ? "Loading…" : "No matching reviews yet.")}</p>
      )}
      {list.map((r) => {
        const update = (patch: object) => send("/reviews/" + r._id, patch, "PUT");
        return (
          <article className="px-box" key={r._id}>
            <b>
              {products.find((p) => p.id === r.productId)?.name || "Removed product"} · {r.moderationStatus}
              {r.reported ? " · Reported" : ""}
            </b>
            <Body r={r} />
            <div className="px-row">
              <button disabled={busy} onClick={() => update({ moderationStatus: "published", reported: false })}>
                Approve
              </button>
              <button disabled={busy} onClick={() => update({ moderationStatus: "hidden", reported: false })}>
                Hide
              </button>
              {r.reported && <button onClick={() => update({ reported: false })}>Dismiss report</button>}
            </div>
            <form
              className="px-row"
              onSubmit={(e) => {
                e.preventDefault();
                update(Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <input
                aria-label="Seller reply"
                name="sellerReply"
                placeholder="Reply to the customer"
                maxLength={800}
                defaultValue={r.sellerReply}
              />
              <button disabled={busy}>Reply</button>
            </form>
          </article>
        );
      })}
    </>
  );
}
