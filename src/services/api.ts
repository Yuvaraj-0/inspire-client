import type {Config,CustomShop} from "@/designs/model";
import type {Policy,Rule,Windows} from "@/returns/terms";
import { sessionToken } from "@/lib/sessionToken";
import { destinationResolver } from "@/lib/storefrontLinks";
import { apiEndpoint } from "@/lib/apiEndpoint";
import { customHost } from "@/lib/domain";


// Multipart uploads let the browser set the boundary.
function getAuthOnly(token = sessionToken()): HeadersInit {
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

export interface SizeVariant {
  size: string;
  stock: number;
  price: number;
}

export interface ColorVariant {
  color: string;
  colorHex: string;
  images: string[];
  sizes: SizeVariant[];
}

export interface ApiProduct {
  personalization?:Config|{mode:"paused"};
  returnRule?:Rule;
  id: string;
  name: string;
  category: string;
  description: string;
  basePrice: number;
  images: string[];
  variants: ColorVariant[];
}

export interface ApiCategory {
  id: string;
  name: string;
}

export interface ApiAnalytics {
  totalProducts: number;
  totalCategories: number;
  totalOrders: number;
  totalStock: number;
  productsPerCategory: { category: string; count: number }[];
  stockDistribution: { name: string; value: number }[];
}

export interface CartItemApi {
  lineAmount?:number; _id?:string; lineId?:string;designId?:string;designRevision?:number;personalized?:boolean;
  productId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  size: string;
  color: string;
}

export interface ApiCart {
  userId: string;
  items: CartItemApi[];
}

export interface ApiOrder {
  id: string;
  userId: {
    _id: string;
    name: string;
    email: string;
  } | string;
  items: CartItemApi[];
  totalAmount: number;
  paymentId?: string;
  razorpayOrderId?: string;
  status: 'pending' | 'paid' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled';
  address: {
    name: string;
    address: string;
    city: string;
    pincode: string;
    landmark?: string;
    phone1: string;
    phone2?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ApiContactMessage {
  _id: string; // Wait, actually standard returned `_id` is fine, but I'll map it to `id` if possible, but let's just use `_id` or let's see what Mongoose returns: it returns `_id` unless transformed. Let's just type it with `_id`.
  firstName: string;
  lastName: string;
  email: string;
  message: string;
  createdAt: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Progress = (percent:number) => void;

// XHR exposes request-body progress. The final response still goes through our
// normal API error and expired-session handling, including 402 and 503.
function designHeaders(path:string): Record<string,string> {
  const match=path.match(/^\/api\/public\/([a-z0-9-]+)\/(products\/[a-f0-9]{24}\/designs(?:\/|$)|checkout\/quote$|orders$|premium\/(payments|recovery|restore)$)/);
  if(!match)return {};
  try{
    const storage="private-design:"+match[1];
    let key=sessionStorage.getItem(storage);
    if(!key&&match[2].startsWith("products/")){
      key=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
      sessionStorage.setItem(storage,key);
    }
    return key?{"X-Design-Key":key}:{};
  }catch{return {}}
}
function uploadWithProgress(path:string, method:string, body:FormData, session:string|null, progress:Progress,signal?:AbortSignal) {
  return new Promise<Response>((resolve,reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, apiEndpoint(path));
    for(const [name,value] of Object.entries(designHeaders(path)))xhr.setRequestHeader(name,value);
    signal?.addEventListener("abort",()=>xhr.abort(),{once:true});
    xhr.onabort=()=>reject(new Error("Upload cancelled."));
    if (session) xhr.setRequestHeader("Authorization", "Bearer " + session);
    xhr.upload.onprogress = e => {
      if(e.lengthComputable) progress(Math.floor(e.loaded * 100 / e.total));
    };
    xhr.onload = () => resolve(new Response(xhr.responseText, {status:xhr.status, statusText:xhr.statusText}));
    xhr.onerror = () => reject(new Error(path.includes("/designs/")?"Connection lost during photo upload. Check your connection and retry.":"Connection lost while uploading. Check your products before retrying."));
    xhr.send(body);
  });
}

export async function request<T>(path: string, options?: RequestInit, progress?: Progress): Promise<T> {
  const session = customHost ? null : sessionToken();
  const res = progress && options?.body instanceof FormData
    ? await uploadWithProgress(path,options.method || "POST",options.body,session,progress,options.signal||undefined)
    : await fetch(apiEndpoint(path), {
    ...options,
    headers: {
      ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...getAuthOnly(session),
      ...designHeaders(path),
      ...(options?.headers || {}),
    },
  });
  // A slow rejection from an older request must never clear a newer login.
  if (res.status === 401 && /^\/api\/(seller|store|billing|super-admin)(\/|$)/.test(path) &&
      !options?.signal?.aborted && sessionToken() === session) {
    window.dispatchEvent(new Event("seller-session-expired"));
  }
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    let message = text || res.statusText;
    try {
      const json = JSON.parse(text);
      message = json.error || json.message || message;
    } catch {
      // Some legacy routes return plain text.
    }
    throw new ApiError(res.status, message);
  }
  return res.json();
}

// ─── Products ────────────────────────────────────────────
export const getProducts = (category?: string) => {
  const query = category ? `?category=${category}` : "";
  return request<ApiProduct[]>(`/products${query}`);
};

export const getProductById = (id: string) => request<ApiProduct>(`/products/${id}`);

export const createProduct = (body: FormData) => request<ApiProduct>("/products", {method:"POST", body});
export const updateProduct = (id: string, body: FormData) => request<ApiProduct>("/products/"+id, {method:"PUT", body});

export const deleteProduct = (id: string) =>
  request<void>(`/products/${id}`, { method: "DELETE" });

// ─── Categories ──────────────────────────────────────────
export const getCategories = () => request<ApiCategory[]>("/categories");
export const createCategory = (name: string) =>
  request<ApiCategory>("/categories", { method: "POST", body: JSON.stringify({ name }) });

// ─── Analytics ───────────────────────────────────────────
export const getAnalytics = () => request<ApiAnalytics>("/analytics");

// ─── Contact Messages ────────────────────────────────────
export const getContactMessages = () => request<ApiContactMessage[]>("/contact/messages");

// ─── Cart ────────────────────────────────────────────────
export const getCartApi = (userId: string) =>
  request<ApiCart>(`/cart/${userId}`);

export const addToCartApi = (item: CartItemApi) =>
  request<ApiCart>("/cart/add", { method: "POST", body: JSON.stringify(item) });

export const updateCartApi = (data: { productId: string; size: string; color?: string; quantity: number }) =>
  request<ApiCart>("/cart/update", { method: "PUT", body: JSON.stringify(data) });

export const removeFromCartApi = (data: { productId: string; size: string; color?: string }) =>
  request<ApiCart>("/cart/remove", { method: "DELETE", body: JSON.stringify(data) });

export const syncCartApi = (items: CartItemApi[]) =>
  request<ApiCart>("/cart/sync", { method: "POST", body: JSON.stringify({ items }) });

export const clearCartApi = () =>
  request<{ message: string }>("/cart/clear", { method: "DELETE" });

// ─── Checkout ────────────────────────────────────────────
export const createCheckoutOrder = (data: { items: CartItemApi[]; totalAmount: number; addressDetails: Record<string, string> }) =>
  request<{ id: string; amount: number; currency: string }>("/checkout", { method: "POST", body: JSON.stringify(data) });

export const verifyPayment = (data: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  items: CartItemApi[];
  totalAmount: number;
  addressDetails: Record<string, string>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
}) => request<{ success: boolean; order: any }>("/verify-payment", { method: "POST", body: JSON.stringify(data) });

// ─── Orders ────────────────────────────────────────────────
export const getMyOrders = () => request<ApiOrder[]>("/orders/my-orders");

// ─── Admin Orders ──────────────────────────────────────────
export const getAdminOrders = () => request<ApiOrder[]>("/orders");
export const updateOrderStatus = (id: string, status: ApiOrder['status']) =>
  request<ApiOrder>(`/orders/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });


export interface StoreSettings {
  canConnectDomain?: boolean;
  customDomain?: string;
  publicUrl?: string;
  name: string;
  slug: string;
  whatsapp: string;
  logo: string;
}

export const getMyStore = (signal: AbortSignal) =>
  request<StoreSettings>("/api/store/me", { signal });

export const checkStoreSlug = (slug: string, signal: AbortSignal) =>
  request<{ slug: string; available: boolean }>(
    "/api/store/slug-available?slug=" + encodeURIComponent(slug), { signal }
  );

export const updateStoreLogo = (logo: string) =>
  request<StoreSettings>("/api/store/me", { method: "PUT", body: JSON.stringify({ logo }) });

export const saveStore = (fields: StoreSettings, editing: boolean) =>
  request<StoreSettings>(editing ? "/api/store/me" : "/api/store", {
    method: editing ? "PUT" : "POST",
    body: JSON.stringify(fields),
  });

export interface PublicStore { id: string; name: string; slug: string; logo: string }
export interface BrandStyle {
  primaryColor: string; secondaryColor: string; backgroundColor: string; textColor: string;
  headingFont: string; bodyFont: string;
}
export interface StoreTemplate extends BrandStyle {
  id: string; name: string; layout: 'split' | 'immersive' | 'editorial' | 'boutique' | 'bento' | 'petal' | 'organic' | 'sport' | 'architectural' | 'cinematic' | 'circuit' | 'homestead' | 'cameo' | 'poster' | 'playground' | 'optic' | 'comic';
}
export type HomeSection = "hero" | "categories" | "featuredProducts" | "newArrivals" | "promotionalBanners" | "about" | "contact";
export type PolicyKey = "shippingPolicy" | "returnPolicy" | "privacyPolicy" | "termsAndConditions";
export interface WebsiteDraft {
  customShop?:CustomShop;
  returns?:Policy;
  labels: Record<"home"|"products"|"about"|"contact"|"featured"|"categories"|"arrivals"|"footer"|"contactHeading"|"viewAll"|"storyLink", string>
    & Partial<Record<import("@/lib/storefrontCopy").CopyKey, string>>;
  accents: Record<string, { caption: string; benefits: string[] }>;
  homepage: {
    autoplay: boolean; slideSeconds: number; customOrder: boolean;
    spotlightId: string; featuredProductIds: string[];
    featuredCategorySections: {alt?: string; category: string; displayName: string; image: string}[];
    showNewArrivals: boolean; showFeaturedProducts: boolean; showCategories: boolean;
    showAboutSection: boolean; showContactSection: boolean; showPromotionalBanners: boolean;
    sectionOrder: HomeSection[];
    promotionalBanners: {alt?: string; image: string; heading: string; description: string; buttonText: string; buttonLink: string}[];
  };
  socialLinks: { instagram: string; facebook: string; youtube: string; x: string };
  seo: {title: string; description: string; socialSharingImage: string};
  faq: {enabled: boolean; items: {question: string; answer: string}[]};
  policies: Record<PolicyKey, { enabled: boolean; heading: string; content: string }>;
  template: string;
  branding: BrandStyle & { favicon: string };
  announcement: { enabled: boolean; text: string; link: string; backgroundColor: string; textColor: string };
  hero: {
    enabled: boolean; alt?: string; desktopImage: string; mobileImage: string; heading: string; subheading: string;
    buttonText: string; buttonLink: string; textAlignment: 'left' | 'center' | 'right';
  };
  about: { enabled: boolean; alt?: string; heading: string; description: string; brandStory: string; mission: string; image: string };
  contact: { enabled: boolean; email: string; phone: string; address: string; workingHours: string; mapLink: string };
}
export interface SellerWebsite {
  publishedReturns?:Policy;
  templateAccess?: Record<Plan, string[]>;
  revision: number; lastPublishedAt: string | null; usingFallback: boolean; plan: Plan;
  catalog: StoreTemplate[]; retainedTemplate?: string; publishedTemplate: string;
  templates: StoreTemplate[]; fonts: string[]; draft: WebsiteDraft;
}
export type PublicWebsite = Partial<Pick<WebsiteDraft, "labels" | "accents" | "homepage" | "socialLinks" | "seo" | "customShop">> & {
  returns?:Policy; faq?: WebsiteDraft["faq"] | null; policies?: Partial<WebsiteDraft["policies"]>;
  customDomain?: string; identity?: import("@/premium/Identity").Brand; ratings?: Record<string,import("@/premium/api").Rating>; features?: { whatsappOrdering: boolean; premiumTools?: boolean; personalizedProducts?:boolean; online?: "simulation"|"razorpay_test"|"razorpay"|null }; template: StoreTemplate; branding: WebsiteDraft["branding"] } &
  { [K in "hero" | "announcement" | "about" | "contact"]: WebsiteDraft[K] | null };
export interface StoreLine { designId?:string;designRevision?:number;personalized?:boolean;productId: string; color: string; size: string; quantity: number }
export interface Delivery {
  name: string; phone: string; email: string; address: string; city: string; state: string; pincode: string;
  phone2: string; landmark: string; deliveryInstructions: string;
}
export interface CheckoutQuote {
  returns?:Policy; windows?:Windows[];
  discount?:{code:string;amount:number;subtotal:number}; quoteId: string; totalAmount: number;
  items: (StoreLine & { name: string; image?: string; price: number; lineAmount: number })[];
}
export interface Confirmation extends Pick<CheckoutQuote, "items" | "totalAmount" | "discount"> {
  whatsappNumber?: string;
  guestTrackingKey?: string;
  orderId: string; paymentMethod: "cod"|"simulation"|"razorpay_test"|"razorpay"; status: ApiOrder["status"];
}

const publicPath = (slug: string) => "/api/public/" + encodeURIComponent(slug);
export async function getStorefront(slug: string, signal: AbortSignal) {
  const [catalog, website] = await Promise.all([
    request<{ store: PublicStore; products: ApiProduct[] }>(publicPath(slug), { signal }),
    request<PublicWebsite>(publicPath(slug) + "/website", { signal }),
  ]);
  const resolve = destinationResolver(catalog.products, website);
  if (website.hero) website.hero.buttonLink = resolve(website.hero.buttonLink);
  if (website.announcement) website.announcement.link = resolve(website.announcement.link);
  for (const banner of website.homepage?.promotionalBanners || []) banner.buttonLink = resolve(banner.buttonLink);
  return { ...catalog, website };
}
export const getStorefrontProduct = (slug: string, id: string, signal: AbortSignal) =>
  request<ApiProduct>(publicPath(slug) + "/products/" + encodeURIComponent(id), { signal });
export const checkoutQuote = (slug: string, items: StoreLine[], signal: AbortSignal,coupon?:string) =>
  request<CheckoutQuote>(publicPath(slug) + "/checkout/quote", {
    method: "POST", body: JSON.stringify({ items,coupon }), signal,
  });
export type DeliveryPin = { consent: true; latitude: number; longitude: number; accuracy: number };
export type OrderDelivery = Delivery & { deliveryPin?: DeliveryPin };
export const placeGuestOrder = (slug: string, requestId: string, delivery: OrderDelivery, items: StoreLine[], quoteId: string,coupon?:string, viaWhatsApp = false,returnProof?:string) =>
  request<Confirmation>(publicPath(slug) + "/orders", {
    method: "POST", body: JSON.stringify({ requestId, delivery, items, quoteId,coupon,returnProof, ...(viaWhatsApp && { viaWhatsApp }) }),
  });

export type Shipping = { courierName: string; trackingNumber: string; trackingUrl: string; estimatedDeliveryDate: string; customerNote: string };
export const saveShipment = (id: string, fields: Shipping, dispatch = false) => request<SellerOrder>(
  sellerBase + "/orders/" + id + (dispatch ? "/ship" : "/shipping"), { method: "PUT", body: JSON.stringify(fields) }
);
export interface SellerOrder extends Omit<ApiOrder, "userId" | "address"> {
  deliveryPin?: DeliveryPin;
  userId: { email?: string; name?: string } | string | null;
  viaWhatsApp?: boolean;
  shipping?: Partial<Shipping>;
  customer?: { email?: string };
  address?: Partial<ApiOrder["address"]> & { state?: string; deliveryInstructions?: string };
  paymentMethod?: "cod" | "razorpay"|"simulation"|"razorpay_test";
}
export interface SellerOverview {
  productCount: number; orderCount: number; planName?: string; plan: string; limit: number | null;
  recentOrders: Pick<SellerOrder, "id" | "totalAmount" | "status" | "createdAt">[];
}
const sellerBase = "/api/seller";
export interface SellerSupportInfo {
  plan: Plan;
  channels: { email: string | null; whatsapp?: string | null; whatsappUsername?: string; phone?: string | null };
}
export const getSellerSupport = (signal: AbortSignal) =>
  request<SellerSupportInfo>(sellerBase + "/support", { signal });
export const sendSellerIssue = (message: string) =>
  request<{ success: boolean }>(sellerBase + "/support", { method: "POST", body: JSON.stringify({ message }) });

export type SellerCategory = { name: string; count: number };
export const sellerCategories = (signal: AbortSignal) =>
  request<SellerCategory[]>(sellerBase + "/categories", { signal });
export const changeSellerCategory = (method: "POST" | "PUT" | "DELETE", name: string, previousName?: string) =>
  request<SellerCategory[]>(sellerBase + "/categories", { method, body: JSON.stringify({ name, previousName }) });

export const getSellerWebsite = (signal: AbortSignal) =>
  request<SellerWebsite>(sellerBase + "/website", { signal });
export const saveWebsite = (revision: number, draft: WebsiteDraft, publish: boolean) =>
  request<SellerWebsite>(sellerBase + "/website/" + (publish ? "publish" : "draft"), {
    method: publish ? "POST" : "PUT", body: JSON.stringify({ revision, draft }),
  });
export const uploadBanner = (image: File) => uploadWebsiteImage(image, "banners");
export const uploadStoreLogo = (image: File) => uploadWebsiteImage(image, "branding");

export function uploadWebsiteImage(image: File, folder: "branding" | "banners" | "about" | "seo" | "categories") {
  const body = new FormData();
  body.append("folder", folder);
  body.append("image", image);
  return request<{ url: string }>(sellerBase + "/website/upload", { method: "POST", body });
}
export const sellerOverview = (signal: AbortSignal) => request<SellerOverview>(sellerBase + "/overview", { signal });
export const confirmGuideStep = (step: "checkout" | "share", completed: boolean) =>
  request<{ completed: boolean }>(sellerBase + "/guide", { method: "PUT", body: JSON.stringify({ step, completed }) });
export const sellerProducts = (signal: AbortSignal) => request<ApiProduct[]>(sellerBase + "/products", { signal });
export const saveSellerProduct = (body: FormData, id?: string, progress?: Progress) => request<ApiProduct>(
  sellerBase + "/products" + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", body }, progress
);
export const deleteSellerProduct = (id: string) => request(sellerBase + "/products/" + id, { method: "DELETE" });
export const sellerOrders = (signal: AbortSignal) => request<SellerOrder[]>(sellerBase + "/orders", { signal });
export const sellerOrder = (id: string, signal: AbortSignal) =>
  request<SellerOrder>(sellerBase + "/orders/" + encodeURIComponent(id), { signal, cache: "no-store" });
export const setSellerOrderStatus = (id: string, status: ApiOrder["status"]) => request<SellerOrder>(
  sellerBase + "/orders/" + id + "/status", { method: "PUT", body: JSON.stringify({ status }) }
);

export type Plan = "free" | "basic" | "premium";
interface PlanFeatures { premiumTools?: boolean; whatsappOrdering: boolean; templateAccess: string[] | "all" }
export interface PlanOption {
  id: string; tier?: Plan; checkout?: boolean; name: string; price: number; productLimit: number | null; features: PlanFeatures;
}
export interface BillingState {
  billingMode?: "off" | "sandbox" | "live";
  revision?: number; subscriptionPrice?: number; automaticPlan?: string; automaticStatus?: string;
  requestedTier?:string;basicCheckout?:boolean;premiumCheckout?:boolean;developmentSwitching: boolean; features: PlanFeatures; plans: PlanOption[];
  plan: string; status: string; currentPeriodEnd: string | null;
  limit: number | null; productCount: number; pending: boolean; whatsappConfigured: boolean;
}
export const getBilling = (signal: AbortSignal) => request<BillingState>("/api/billing/me", { signal });
export const setDevelopmentPlan = (plan: BillingState["plan"]) =>
  request<{ plan: BillingState["plan"] }>("/api/billing/development-plan", { method: "POST", body: JSON.stringify({ plan }) });
export const subscribePlan = (id: string, revision = 0) => request<{ key: string; subscriptionId: string }>("/api/billing/subscribe/" + encodeURIComponent(id) + "/" + revision, { method: "POST" });
export const whatsappEligibility = (slug: string, signal: AbortSignal) =>
  request<{ eligible: boolean }>(publicPath(slug) + "/whatsapp", { signal });
export const whatsappCart = (slug: string, items: StoreLine[]) =>
  request<{ url: string }>(publicPath(slug) + "/whatsapp", { method: "POST", body: JSON.stringify({ items }) });

export type GuideId = "create" | "product" | "website" | "checkout" | "share" | "payments" | "domain" | "processing" | "shipping" | "delivery";
export interface GuideTopic {
  id: GuideId;
  title: string;
  question: string;
  steps: string[];
  screenshot: string;
  video?: string;
  done?: boolean;
}
export interface SellerGuide {
  topics: GuideTopic[];
  tier?: Plan;
  planName?: string;
  templates?: number;
  limit?: number | null;
  full?: boolean;
  ai: boolean;
}
export const sellerGuide = (signal: AbortSignal) =>
  request<SellerGuide>(sellerBase + "/guide", { signal, cache: "no-store" });
export const askGuide = (question: string, signal: AbortSignal) =>
  request<{ id?: GuideId; answer?: string }>(sellerBase + "/guide/chat", {
    method: "POST", body: JSON.stringify({ question }), signal,
  });
