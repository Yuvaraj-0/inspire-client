import type { Confirmation, Delivery } from "@/services/api";

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const amount = (price: number) => "₹" + price.toFixed(2);

export function orderPhoto(image?: string) {
  if (!image) return;
  try {
    const url = new URL(image, window.location.origin);
    if (!url.username && !url.password &&
      (url.protocol === "https:" || (url.protocol === "http:" && url.hostname === window.location.hostname)))
      return url.href;
  } catch { /* Products without a usable public image still have a product link. */ }
}

// Use purchased lines and totals from the receipt. Never include the private tracking key or GPS pin.
export function orderMessage(store: string, storefront: string, platform: string, receipt: Confirmation, d: Delivery) {
  const address = [d.address,d.landmark,d.city,d.state,d.pincode].map(clean).filter(Boolean).join(", ");
  return [
    clean(store) + " · COD order #" + receipt.orderId,
    "Seller order: " + platform + "/dashboard/orders?order=" + receipt.orderId,
    "Buyer: " + clean(d.name),
    "Mobile: " + clean(d.phone),
    d.phone2.trim() && "Second mobile: " + clean(d.phone2),
    d.email.trim() && "Email: " + clean(d.email),
    "Address: " + address,
    d.deliveryInstructions.trim() && "Delivery instructions: " + clean(d.deliveryInstructions),
    receipt.items.some(i=>i.personalized||i.designId)&&"Personalization supplied. Open the seller order to view artwork.",
    ...receipt.items.map((item, i) => {
      const details = [item.name,item.color,item.size].filter(Boolean).map(clean).join(" / ");
      const photo = orderPhoto(item.image);
      return [
        `\n${i+1}. ${details} × ${item.quantity} @ ${amount(item.price)} = ${amount(item.lineAmount)}`,
        "Product: " + storefront + "/products/" + item.productId,
        photo && "Photo: " + photo,
      ].filter(Boolean).join("\n");
    }),
    receipt.discount && "Discount: " + clean(receipt.discount.code) + " −" + amount(receipt.discount.amount),
    "\nTotal on delivery: " + amount(receipt.totalAmount),
  ].filter(Boolean).join("\n");
}

export function whatsappLink(number: string, text: string) {
  if (!/^[1-9]\d{9,14}$/.test(number)) return null;
  const link = new URL("https://wa.me/" + number);
  link.searchParams.set("text", text);
  return { href: link.href.length > 7500 ? link.origin + link.pathname : link.href, copyFirst: link.href.length > 7500 };
}
