import { sellerGuide, type GuideId, type GuideTopic } from "@/services/api";
import { useSellerData } from "../sellerData";

export const useGuide = () => useSellerData("guide", sellerGuide);
export const core = (t: GuideTopic) => ["create", "product", "website", "checkout", "share"].includes(t.id);

const keywords: [GuideId, RegExp][] = [
  ["checkout", /whatsapp|cash on delivery/],
  ["shipping", /ship|courier|track|parcel|dispatch|packag/],
  ["delivery", /delivered|out for delivery/],
  ["payments", /kyc|bank account|bank details|settlement|payment activation/],
  ["processing", /order|fulfil|pack|status/],
  ["payments", /razorpay|upi|online pay|payment integration/],
  ["checkout", /cash|cod\b|pay|checkout|phone/],
  ["domain", /domain|dns|hostname/],
  ["website", /website|template|design|publish|customi|logo|banner|theme|about page|contact page|faq|policies/],
  ["share", /share|store link|store url|preview/],
  ["product", /product|stock|size|variant|price|photo|categor|catalog|colou?r/],
  ["create", /create|slug|store name|start/],
];

// Cross-page questions have a short answer even when the seller is on Overview.
const answers: [RegExp, string, premium?: boolean][] = [
  [/extra photos|photo charge/, "Choose Ordered photos in Personalization. Set the maximum, photos included and extra price per photo. Check the unit price in Preview as customer.", true],
  [/download.*design|artwork|print job/, "In Orders, filter Personalized, open details and expand the design. Download original artwork for printing. The preview shows approximate placement."],
  [/personali[sz]|shirt photo|mockup|print area/, "Open Products → Add product → Personalization. Choose T-shirt. Edit Front photo and choose your price and minimum resolution. Add a blank shirt mockup and draw a print area. Save product when ready.", true],
  [/inspect|restock/, "In Orders → Returns & exchanges, open the request. After receiving the parcel, inspect it and only restock matching, resellable variants. Leave restock off for damaged or incorrect items."],
  [/refund/, "After inspection, record COD only after you have repaid the buyer. Online refunds require verified merchant confirmation. A typed reference alone leaves the case pending."],
  [/return|exchange/, "Publish your windows and charges under Website → FAQs & policies → Returns. Override exceptions in Products. Open Orders → Returns & exchanges to review evidence, request details or explain your decision."],
  [/categor|collection group/, "Open Products → Manage categories. Add a group like Bags, then choose it on each product. Rename updates linked products. Move items to another category before deleting an empty group. Use Website → Products & collections to feature it."],
  [/size|stock|swatch|colou?r variant/, "In Products, add or edit an item. Choose Add color and name the shade. Enter each size, its stock and its price. Use Add size for more rows. For example, Navy, M, 8 units, ₹499. Save product when ready."],
  [/banner|slideshow|announcement/, "In Website, select Banner for your headline, images and shopping button. Use Slides for additional promotions. Preview both screen sizes and publish the changes."],
  [/logo|crop/, "Open Settings → Upload logo. Choose a PNG, JPEG or WebP up to 5 MB, adjust the crop, then choose Apply crop and Save changes. In Website, choose Save logo."],
  [/about page|contact page/, "In Website, open About and contact. Introduce your business and enter public contact details. Enable each page, check its text in Preview and publish."],
  [/billing|renewal|subscri|upgrade|pricing|change.*plan/, "Open Billing to check the current plan and compare features. Expand each group for details. Refresh after checkout. For payments from your own shoppers, use Payments."],
  [/coupon|discount code/, "In Marketing → Coupons, choose Create coupon. Enter a code, discount, usage limits and dates. Select eligible items, check Active and save. Test the code in your cart.", true],
  [/abandoned|cart reminder|recover.*cart/, "Open Marketing → Abandoned carts. Check delivery status, set the reminder delay, optionally enter a coupon, then save the rules. Only eligible customers who opted in receive reminders.", true],
  [/bulk|subscribers|email campaign|whatsapp campaign/, "Choose Bulk email or Bulk WhatsApp in Marketing. Check subscribers and sending availability, save a draft, then review and confirm the message and send time.", true],
  [/campaign|marketing|promotion/, "In Marketing → Campaigns, choose a design, edit its message, image and link, then preview. Set the time zone, dates and publication option before saving.", true],
  [/\breviews?\b|rating|feedback/, "Open Reviews. Filter by product, stars or moderation state. Check the feedback before approving, hiding or replying. Leave private customer details out of public replies.", true],
  [/analytics|sales report|revenue|export/, "Open Analytics, select an IST date range and compare orders with confirmed revenue. Select a product for unit trends or export the report as CSV.", true],
  [/customer list|customers|segment/, "Open Customers and search by name, phone or email. Use Segment to narrow the list and expand a customer to review their orders.", true],
  [/ai studio|generate|write.*description/, "Choose a tool in AI Studio, fill in the brief and choose the tone and language. Review the generated text before applying it to a draft.", true],
];
export type Exchange = { question: string; topic?: GuideTopic; message?: string; ai?: boolean; step?: number };
export function localAnswer(question: string, topics: GuideTopic[]): Exchange {
  const text = question.toLowerCase();
  const answer = topics.length > 1 && answers.find(([pattern]) => pattern.test(text));
  if (answer) return { question, message: answer[2] && !topics.some(t => t.id === "payments")
    ? "This tool needs Premium. You can compare plans in Billing. " + answer[1] : answer[1] };
  const id = keywords.find(([, pattern]) => pattern.test(text))?.[0];
  const topic = /what.*next|where.*start/.test(text) ? topics.find(t => core(t) && !t.done) :
    topics.find(t => t.id === id);
  if (topic) return { question, topic };
  if (topics.length === 1 && topics[0].id === "create") return { question, topic: topics[0], message: "Start by creating your store." };
  if (id === "payments" || id === "domain") return { question, message: "That tool needs Premium access. Check Billing for the plans available to you.",
    topic: topics.find(t => t.id === (id === "payments" ? "checkout" : "share")) };
  if (["shipping","processing","delivery"].includes(id ?? "")) return { question,
    message: "Your first purchase will unlock the packing, tracking and delivery guides. You can always open Orders to check for purchases." };
  return { question, message: "I couldn't match that to a guide. Choose a question below or contact support." };
}
