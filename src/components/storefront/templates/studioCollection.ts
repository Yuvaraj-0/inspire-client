import type { ApiProduct, StoreTemplate } from "@/services/api";
import type { PreviewProps } from "./PagePreview";
import type { registry } from "./registry";

// Only the seller gallery imports this module. The preview is built from
// scratch so a sample cannot inherit private data or enter the seller draft.
const artwork = import.meta.glob<string>("/src/assets/studio/*.webp", {
  eager: true, query: "?url", import: "default",
});
const asset = (key: string) => artwork["/src/assets/studio/" + key + ".webp"];

type Showcase = {
  reference: string;
  brand: string;
  headline: string;
  description: string;
  action: string;
  cover: string;
  items: [image: string, name: string, category: string, price: number][];
};

const collection = {
  relay: {
    reference: "wh-1026", brand: "Voltpoint", headline: "Turn up the everyday",
    description: "Personal audio, wearables and desk gear, picked for the way you move.",
    action: "Shop devices", cover: "headphones",
    items: [
      ["headphones", "Quiet One", "Headphones", 6490], ["watch", "Pulse Mini", "Watches", 3490],
      ["buds", "Pocket Duo", "Earbuds", 2190], ["speaker", "Room Radio", "Speakers", 4490],
    ],
  },
  haven: {
    reference: "wh-1444", brand: "Ochre House", headline: "Afternoons at home",
    description: "Hand-thrown stoneware, soft light and furniture for the rooms we return to.",
    action: "Browse the collection", cover: "home",
    items: [
      ["vase", "Two-handled vessel", "Ceramics", 2290], ["lamp", "Honey table lamp", "Lighting", 4290],
      ["home", "Sundial sofa", "Furniture", 38900],
    ],
  },
  filigree: {
    reference: "wh-1042", brand: "Liora", headline: "Pearl & petal",
    description: "Sculpted gold meets the soft glow of freshwater pearls.",
    action: "Discover the pieces", cover: "pearl",
    items: [
      ["drops", "Petal drops", "Earrings", 4200], ["ring", "Ripple ring", "Rings", 3400],
      ["pendant", "Sun pendant", "Necklaces", 5600],
    ],
  },
  confetti: {
    reference: "wh-1050", brand: "Loop Press", headline: "Carry a little colour",
    description: "Small-run prints on everyday canvas.", action: "See the totes", cover: "",
    items: [
      ["poppy", "Poppy tote", "Botanical", 950], ["sun", "Sol tote", "Sunshine", 950],
      ["tide", "High tide tote", "Waves", 950], ["shell", "Conch tote", "Seaside", 950],
    ],
  },
  pawprint: {
    reference: "wh-1398", brand: "Fetch Club", headline: "Ready for a walk?",
    description: "From the first stretch to the last lap around the park.",
    action: "Shop now", cover: "dogs",
    items: [
      ["collar", "Trail collar", "Walk", 1190], ["rope", "Knot tug", "Play", 590],
      ["bed", "Cloud bed", "Sleep", 2190], ["bowl", "Sunny bowl", "Eat", 790],
    ],
  },
  vista: {
    reference: "wh-1420", brand: "Noon Optics", headline: "In sharp focus",
    description: "Bold acetate frames cut for bright city days.", action: "Explore frames", cover: "campaign",
    items: [
      ["glasses", "Forma 01", "Acetate", 4990], ["tortoise", "Avenue 02", "Oversized", 5590],
      ["aviator", "Pilot 03", "Wire", 4590], ["red", "Flick 04", "Cat eye", 4990],
    ],
  },
  halftone: {
    reference: "wh-1359", brand: "Panel Pop", headline: "Beyond the last panel",
    description: "An indie comic shop for deep-space explorers, ocean divers and anyone with room for one more issue.",
    action: "Find your next read", cover: "robot",
    items: [
      ["robot", "The Tin Voyager", "Robots", 450], ["rocket", "Escape Velocity", "Space", 570],
      ["squid", "Deep Blue", "Adventure", 520],
    ],
  },
} satisfies Partial<Record<keyof typeof registry, Showcase>>;

export function studioDesign(id: string): Showcase | undefined {
  return Object.prototype.hasOwnProperty.call(collection, id) ? collection[id as keyof typeof collection] : undefined;
}

export function sampleShop(template: StoreTemplate): PreviewProps | undefined {
  const sample = studioDesign(template.id);
  if (!sample) return;
  const products: ApiProduct[] = sample.items.map(([key, name, category, basePrice]) => ({
    id: "sample-" + key, name, category, basePrice, variants: [], images: [asset(key)],
    description: sample.description,
  }));
  return {
    store: { name: sample.brand, slug: "studio-sample", logo: "", whatsapp: "" },
    products,
    website: {
      template, branding: { primaryColor: "", secondaryColor: "", backgroundColor: "", textColor: "",
        headingFont: "", bodyFont: "", favicon: "" },
      hero: { enabled: true, heading: sample.headline, subheading: sample.description,
        desktopImage: sample.cover ? asset(sample.cover) : "", mobileImage: template.id === "pawprint" ? asset("dog") : "",
        textAlignment: "left", buttonText: sample.action, buttonLink: "/products" },
      announcement: null,
      about: { enabled: true, heading: "Our studio", description: sample.description,
        image: products[0].images[0], brandStory: "", mission: "" },
      contact: { enabled: true, email: "studio@example.invalid", phone: "", address: "", mapLink: "", workingHours: "" },
      faq: { enabled: true, items: [{ question: "How can I get in touch?", answer: "Visit our contact page to email the studio." }] },
      policies: {
        shippingPolicy: { enabled: true, heading: "Shipping", content: "We pack orders on weekdays. Look for a tracking link when your parcel leaves our studio." },
        returnPolicy: { enabled: true, heading: "Returns", content: "To start a return, send our team your order number and the name of the item." },
        privacyPolicy: { enabled: true, heading: "Privacy", content: "This sample store previews how your privacy information will appear to shoppers." },
        termsAndConditions: { enabled: true, heading: "Store terms", content: "This is a preview. All products and prices shown here are examples." },
      },
      homepage: {
        autoplay: false, slideSeconds: 6, customOrder: false, spotlightId: products[0].id,
        featuredProductIds: [], featuredCategorySections: [], promotionalBanners: [],
        showNewArrivals: false, showFeaturedProducts: true, showCategories: true,
        showAboutSection: true, showContactSection: true, showPromotionalBanners: false,
        sectionOrder: ["hero", "featuredProducts", "categories", "about", "contact", "newArrivals", "promotionalBanners"],
      },
    },
  };
}
