import { useState } from "react";
import { MessageCircle, Copy, Image as ImageIcon } from "lucide-react";
import type { Confirmation, Delivery } from "@/services/api";
import { customHost } from "@/lib/domain";
import { orderMessage, orderPhoto, whatsappLink } from "@/lib/whatsappOrder";
import { useShop } from "./Storefront";

// Click-to-chat can only prefill text. On supported devices the buyer may also
// share the files themselves through the device's share sheet, choosing the chat.
function PhotoShare({ urls, number, orderId }: { urls: string[]; number: string; orderId: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  if (!navigator.canShare || !navigator.share || !urls.length || urls.length > 10) return null;

  async function share() {
    if (files.length) {
      try {
        await navigator.share({ files, text: "Order #" + orderId });
      } catch (e) {
        if (!(e instanceof Error && e.name === "AbortError")) setNotice("Use the photo links in your order message.");
      }
      return;
    }
    setLoading(true);
    try {
      const images: File[] = [];
      let size = 0;
      for (const url of urls) {
        const res = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
        const type = res.headers.get("content-type")?.split(";")[0] || "";
        if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(type)) throw Error();
        const data = await res.blob();
        size += data.size;
        if (size > 12_000_000) throw Error();
        images.push(new File([data], "product-" + (images.length+1) + "." + type.slice(6), { type }));
      }
      if (!navigator.canShare({ files: images })) throw Error();
      setFiles(images);
      setNotice("Choose WhatsApp, then the seller at +" + number + ".");
    } catch { setNotice("Photo files unavailable on this device. The message includes photo links."); }
    finally { setLoading(false); }
  }
  return <>
    <button type="button" disabled={loading} onClick={share}><ImageIcon size={16}/>
      {loading ? "Preparing…" : files.length ? "Share photo files" : "Prepare photo attachments"}
    </button>
    {notice && <p role="status">{notice}</p>}
  </>;
}

export default function WhatsAppReceipt({ confirmation, delivery }: { confirmation: Confirmation; delivery: Delivery }) {
  const { store, root } = useShop();
  const [notice, setNotice] = useState("");
  const number = confirmation.whatsappNumber || "";
  const platform = customHost ? "https://techvstore.vercel.app" : window.location.origin;
  const storefront = window.location.origin + (customHost ? "" : root);
  const message = orderMessage(store.name, storefront, platform, confirmation, delivery);
  const link = whatsappLink(number, message);
  const photos = Array.from(new Set(confirmation.items.flatMap(item => orderPhoto(item.image) || [])));
  if (!link) return <p role="alert">The order is saved. Contact the store to share your order number.</p>;
  return <section className="co-wa">
    <h2><MessageCircle size={19}/>Send to {store.name}</h2>
    <p>Your order is saved. {link.copyFirst ? "Copy the full message, open WhatsApp and paste it into the chat." :
      "Review the message, open WhatsApp and tap Send."} The seller’s number is +{number}.</p>
    <details>
      <summary>Review order message</summary>
      <p className="whitespace-pre-wrap break-words">{message}</p>
    </details>
    <div className="co-wa-actions">
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(message); setNotice("Order message copied."); }
        catch { setNotice("Open the message above and copy it manually."); }
      }}><Copy size={16}/>Copy message</button>
      <PhotoShare urls={photos} number={number} orderId={confirmation.orderId}/>
    </div>
    {notice && <p role="status">{notice}</p>}
    <a className="sf-button" href={link.href} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>
  </section>;
}
