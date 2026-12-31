import {
  Activity,
  AlarmClock,
  AtSign,
  BadgePercent,
  BarChart3,
  Boxes,
  CalendarClock,
  ChartNoAxesCombined,
  CircleDollarSign,
  Clock3,
  Contact,
  Crop,
  Database,
  FileDown,
  FileText,
  GalleryHorizontal,
  Globe2,
  Headphones,
  Heart,
  History,
  Home,
  Image,
  Inbox,
  IndianRupee,
  LayoutTemplate,
  LineChart,
  ListOrdered,
  LogIn,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Package,
  PackageCheck,
  Palette,
  Phone,
  ReceiptText,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Store,
  SwatchBook,
  Tags,
  TicketPercent,
  Truck,
  Type,
  UserPlus,
  UserRound,
  Users,
  WandSparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { registry } from "@/components/storefront/templates/registry";
import type { PlanOption, SellerSupportInfo } from "@/services/api";

export function templateCount(option: PlanOption) {
  const templates = option.features.templateAccess;
  return templates === "all" ? Object.keys(registry).length : templates.length;
}

export function supportLevel(option: PlanOption) {
  return option.features.premiumTools ? "Phone" : (option.tier || option.id) === "free" ? "Email" : "WhatsApp";
}

type Rule =
  | "included"
  | "products"
  | "templates"
  | "whatsapp"
  | "premium"
  | "domain"
  | "payment"
  | "merchant"
  | "local"
  | "delivery"
  | "email"
  | "chat"
  | "phone"
  | "store";
type Feature = {
  id: string;
  label: string;
  icon: LucideIcon;
  brief: string;
  rule: Rule;
};
type Group = {
  id: string;
  name: string;
  icon: LucideIcon;
  summary: (plan: PlanOption, development: boolean) => string;
  features: Feature[];
};

function feature(id: string, label: string, icon: LucideIcon, brief: string, rule: Rule = "included"): Feature {
  return { id, label, icon, brief, rule };
}

export const groups: Group[] = [
  {
    id: "products",
    name: "Store & products",
    icon: Package,
    summary: (plan) => (plan.productLimit ?? "Unlimited") + " products",
    features: [
      feature("stores", "Stores per account", Store, "Each seller account can manage one store.", "store"),
      feature("limit", "Product limit", Boxes, "", "products"),
      feature("categories", "Product categories", Tags, "Add, rename and organize categories for your store."),
      feature(
        "images",
        "Product images",
        Image,
        "Upload main and variant photos when image hosting is configured.",
      ),
      feature("variants", "Product variants", SwatchBook, "Offer different colors and sizes for one product."),
      feature("stock", "Inventory & stock", Database, "Track stock quantities for each size and color."),
      feature("prices", "Product pricing", IndianRupee, "Set a base price and individual variant prices."),
    ],
  },
  {
    id: "design",
    name: "Website design",
    icon: LayoutTemplate,
    summary: (plan) => templateCount(plan) + (templateCount(plan) === 1 ? " template" : " templates"),
    features: [
      feature("templates", "Website templates", LayoutTemplate, "", "templates"),
      feature("customize", "Store customization", Settings2, "Edit your store name, link and contact details."),
      feature("logo", "Logo upload & crop", Crop, "Crop your logo in Settings before uploading it."),
      feature("colors", "Custom colors", Palette, "Set your storefront colors to match your brand."),
      feature("fonts", "Custom fonts", Type, "Choose heading and body fonts from the available options."),
      feature(
        "homepage",
        "Homepage editing",
        Home,
        "Customize your hero, featured products and category sections.",
      ),
      feature(
        "announcements",
        "Announcement bar",
        Megaphone,
        "Publish a short message and an optional link above your store.",
      ),
      feature("banners", "Promo banners", GalleryHorizontal, "Add promotional images and links to your homepage."),
      feature("about", "About page", FileText, "Tell shoppers about your business."),
      feature("contact", "Contact page", Contact, "Share your store’s contact details with shoppers."),
      feature("policies", "Store policies", ShieldCheck, "Publish shipping, return, privacy and terms pages."),
      feature(
        "domain",
        "Custom domain",
        Globe2,
        "Connect your domain after DNS verification and certificate setup.",
        "domain",
      ),
      feature(
        "branding",
        "Branding removal",
        WandSparkles,
        "Hide platform branding and personalize your storefront footer.",
        "premium",
      ),
    ],
  },
  {
    id: "customers",
    name: "Customers",
    icon: Users,
    summary: (plan) => (plan.features.premiumTools ? "Reviews & wishlist" : "Guest & sign-in"),
    features: [
      feature("guest", "Guest checkout", ShoppingBag, "Customers can place orders without creating an account."),
      feature("unlimited-customers", "Unlimited customers", Users, "Customers can register without a per-store account limit.", "premium"),
      feature("register", "Registration", UserPlus, "Shoppers can create an account to manage their purchases."),
      feature("login", "Customer login", LogIn, "Returning customers can sign in to their account."),
      feature("profile", "Customer profile", UserRound, "Customers can review and edit their profile details."),
      feature("address", "Saved addresses", MapPin, "Customers can save delivery addresses for future orders."),
      feature("history", "Order history", History, "Customers can view previous purchases from your store."),
      feature(
        "tracking",
        "Order tracking",
        PackageCheck,
        "Show order progress and the shipping details you provide.",
      ),
      feature("wishlist", "Wishlist", Heart, "Signed-in shoppers can save products for later.", "premium"),
      feature(
        "reviews",
        "Product reviews",
        MessagesSquare,
        "Moderate feedback from buyers after delivery.",
        "premium",
      ),
      feature("personalized-products","Personalized products",Settings2,"Collect names, print-ready instructions and private photos. Price extras and track production.","premium"),
      feature("ratings", "Product ratings", Star, "Show average star ratings from approved reviews.", "premium"),
    ],
  },
  {
    id: "orders",
    name: "Orders & payments",
    icon: Wallet,
    summary: (plan, development) => {
      if (plan.features.premiumTools) return development ? "COD + preview" : "COD + test";
      return plan.features.whatsappOrdering ? "COD + WhatsApp" : "Cash on delivery";
    },
    features: [
      feature(
        "manage",
        "Order management",
        ListOrdered,
        "View purchases, order totals and delivery details for your store.",
      ),
      feature("status", "Status updates", RefreshCw, "Update fulfillment status as an order progresses."),
      feature(
        "shipping",
        "Shipping details",
        Truck,
        "Enter the courier and tracking number to mark an order shipped. Update delivery manually.",
      ),
      feature("cod", "Cash on delivery", ReceiptText, "Collect payment when you deliver the order."),
      feature(
        "wa",
        "WhatsApp ordering",
        MessageCircle,
        "Receive confirmed orders with delivery details, product photos and a link to the order.",
        "whatsapp",
      ),
      feature(
        "payments",
        "Online payments",
        Wallet,
        "Test online checkout with a configured sandbox merchant. Live payments are disabled.",
        "payment",
      ),
      feature(
        "upi",
        "UPI payments",
        Smartphone,
        "UPI depends on eligible Razorpay test methods. The simulator cannot transfer money.",
        "merchant",
      ),
      feature(
        "razorpay",
        "Razorpay checkout",
        CircleDollarSign,
        "Customer checkout needs separate merchant test credentials.",
        "merchant",
      ),
    ],
  },
  {
    id: "analytics",
    name: "Analytics & AI",
    icon: ChartNoAxesCombined,
    summary: (plan) => (plan.features.premiumTools ? "Advanced reports" : "Overview"),
    features: [
      feature(
        "overview",
        "Dashboard overview",
        Activity,
        "See your current plan, product usage and recent orders.",
      ),
      feature("performance", "Product analytics", BarChart3, "Review how individual products perform.", "premium"),
      feature(
        "sales",
        "Sales analytics",
        LineChart,
        "Explore sales trends across a selected date range.",
        "premium",
      ),
      feature(
        "revenue",
        "Revenue reports",
        IndianRupee,
        "Compare gross sales and paid revenue. Simulations are excluded.",
        "premium",
      ),
      feature(
        "buyers",
        "Customer analytics",
        Users,
        "Review order frequency and lifetime purchase value.",
        "premium",
      ),
      feature("export", "CSV export", FileDown, "Download a CSV report from Analytics.", "premium"),
      feature(
        "copy",
        "AI product copy",
        Sparkles,
        "Create a product description draft using local English or Tamil templates.",
        "local",
      ),
      feature(
        "marketing-copy",
        "AI marketing copy",
        Send,
        "Prepare campaign copy using local templates. Review it before publishing.",
        "local",
      ),
      feature("ai-history", "AI draft history", Clock3, "Revisit saved drafts in AI Studio.", "premium"),
    ],
  },
  {
    id: "support",
    name: "Developer support",
    icon: Headphones,
    summary: supportLevel,
    features: [
      feature("inbox", "Support inbox", Inbox, "Report website issues from Support in your dashboard."),
      feature("email", "Email support", AtSign, "Open an email draft addressed to the developer.", "email"),
      feature(
        "chat",
        "WhatsApp support",
        MessageCircle,
        "Start a WhatsApp chat with the developer about a website issue.",
        "chat",
      ),
      feature("phone", "Direct phone support", Phone, "Open your phone app to call the developer.", "phone"),
    ],
  },
  {
    id: "marketing",
    name: "Marketing",
    icon: Megaphone,
    summary: () => "Campaigns & offers",
    features: [
      feature(
        "coupons",
        "Discount coupons",
        TicketPercent,
        "Create percentage or fixed discounts with dates, usage limits and eligibility rules.",
        "premium",
      ),
      feature(
        "festival",
        "Festival campaigns",
        BadgePercent,
        "Create seasonal offers with campaign artwork and a shopping link.",
        "premium",
      ),
      feature("schedule", "Scheduled offers", CalendarClock, "Set start and end times for promotions.", "premium"),
      feature(
        "countdown",
        "Countdown banners",
        AlarmClock,
        "Show the time remaining on a limited offer.",
        "premium",
      ),
      feature(
        "segments",
        "Customer segments",
        Users,
        "Filter shoppers by purchase history, spending and inactivity.",
        "premium",
      ),
      feature(
        "recovery",
        "Cart recovery rules",
        ShoppingCart,
        "Choose a reminder delay and an optional coupon for saved carts.",
        "premium",
      ),
      feature(
        "reminders",
        "Recovery emails",
        Mail,
        "Remind verified customers who opt in when email delivery is configured.",
        "delivery",
      ),
      feature("bulk-email", "Bulk email", Mail, "Schedule email campaigns for subscribers.", "delivery"),
      feature("bulk-whatsapp", "Bulk WhatsApp", Megaphone, "Send approved WhatsApp templates to subscribers.", "delivery"),
    ],
  },
];

export interface PlanContext {
  option: PlanOption;
  development: boolean;
  support?: SellerSupportInfo;
  whatsappConfigured: boolean;
}
type Indicator = "included" | "locked" | "preview" | "setup" | "unavailable" | "value";
export function resolveFeature(
  item: Feature,
  { option, development, support, whatsappConfigured }: PlanContext,
): {
  indicator: Indicator;
  text: string;
  brief: string;
} {
  const { rule, brief } = item;
  const { features, productLimit } = option;
  const id = option.tier || option.id;
  const locked = (tier: string) => ({
    indicator: "locked" as const,
    text: tier,
    brief: brief + " Available on " + tier + (tier === "Basic" ? " and Premium." : "."),
  });
  if (rule === "store") return { indicator: "value", text: "1", brief };
  if (rule === "products")
    return {
      indicator: "value",
      text: String(productLimit ?? "Unlimited"),
      brief: productLimit === null ? "Add products without a plan limit." : `List up to ${productLimit} products. Variants share a product slot.`,
    };
  if (rule === "templates") {
    const allowed = features.templateAccess;
    const names =
      allowed === "all" ? null : allowed.map((name) => name.charAt(0).toUpperCase() + name.slice(1)).join(", ");
    return {
      indicator: "value",
      text: String(templateCount(option)),
      brief: names ? `Available designs include ${names}.` : "Choose from every design in the template gallery.",
    };
  }
  if ((rule === "whatsapp" && !features.whatsappOrdering) || (rule === "chat" && id === "free"))
    return locked("Basic");
  if (rule === "phone" && id !== "premium") return locked("Premium");
  if (["premium", "domain", "local", "payment", "merchant", "delivery"].includes(rule) && !features.premiumTools)
    return locked("Premium");
  if (rule === "delivery")
    return development
      ? { indicator: "preview", text: "Preview", brief: brief + " No messages leave the local preview." }
      : { indicator: "setup", text: "Provider setup", brief: brief + " Check delivery status in Marketing." };
  if (rule === "local")
    return development
      ? { indicator: "preview", text: "Preview", brief }
      : {
          indicator: "unavailable",
          text: "Unavailable",
          brief: "Only a local preview is available. No live provider is enabled.",
        };
  if (rule === "payment" && development)
    return {
      indicator: "preview",
      text: "Preview",
      brief: "Simulate checkout results in Payments. No money changes hands.",
    };
  if (rule === "domain" && development)
    return {
      indicator: "preview",
      text: "Preview",
      brief: "Simulate a .test domain locally. Your public domain stays unchanged.",
    };
  if (rule === "domain" || rule === "merchant" || rule === "payment")
    return { indicator: "setup", text: "Setup required", brief };
  if (rule === "whatsapp" && !whatsappConfigured)
    return {
      indicator: "setup",
      text: "Setup required",
      brief: "Add a valid WhatsApp number in Settings to receive order details.",
    };
  const channel = rule === "chat" ? "whatsapp" : rule === "email" || rule === "phone" ? rule : null;
  if (channel && support?.channels[channel] === null)
    return {
      indicator: "setup",
      text: "Setup required",
      brief: "The developer hasn’t added this contact yet. You can use the support inbox.",
    };
  return { indicator: "included", text: "Included", brief };
}

// Use the card’s entitlements for both its rows and its counts, even when another tier is active.
export function planGroups(context: PlanContext) {
  return groups.flatMap((group) => {
    const features = group.features.flatMap((feature) => {
      const detail = resolveFeature(feature, context);
      if (detail.indicator === "locked" || detail.indicator === "unavailable") return [];
      return [{ ...feature, ...detail }];
    });
    if (!features.length) return [];
    const name = group.id === "analytics" && !context.option.features.premiumTools ? "Dashboard" : group.name;
    return [{ ...group, name, features, summary: group.summary(context.option, context.development) }];
  });
}
