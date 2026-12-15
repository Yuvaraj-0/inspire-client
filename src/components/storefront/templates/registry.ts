import type { ApiProduct, PublicWebsite, StoreSettings } from "@/services/api";
import type { Layout } from "./types";
import {
  LayoutGrid,
  Orbit,
  Aperture,
  Diamond,
  Boxes,
  Flower2,
  Leaf,
  ChevronsRight,
  Columns3,
  Sparkle,
} from "lucide-react";

export type HomeProps = {
  products: ApiProduct[];
  store: Pick<StoreSettings, "name" | "slug" | "logo">;
  website: PublicWebsite;
};
type Loader = () => Promise<Layout>;
function entry(
  description: string,
  industry: string,
  tier: string,
  symbol: typeof Orbit,
  collections: string,
  title: string,
  load: Loader,
) {
  return { description, industry, tier, symbol, collections, title, load };
}
// Tier is a display label. The server's selectable list always governs Apply and Publish.
export const registry = {
  orbit: entry(
    "A split introduction and a straightforward four-column shop.",
    "General retail",
    "Free",
    LayoutGrid,
    "Explore",
    "View collection",
    () => import("./orbit/Home"),
  ),
  eclipse: entry(
    "Browse a spotlight deck, then narrow the range with side filters.",
    "Gaming & accessories",
    "Basic",
    Orbit,
    "Browse collections",
    "Explore the range",
    () => import("./eclipse/Home"),
  ),
  prism: entry(
    "Shop a lookbook with editorial spreads and quick size selection.",
    "Fashion & apparel",
    "Basic",
    Aperture,
    "The index",
    "From the lookbook",
    () => import("./prism/Home"),
  ),
  aurelia: entry(
    "A panoramic introduction and a curated gallery of paired pieces.",
    "Jewellery & designer",
    "Premium",
    Diamond,
    "Collections",
    "Selected pieces",
    () => import("./aurelia/Home"),
  ),
  nexus: entry(
    "Explore an interactive mosaic of features and product tiles.",
    "Electronics & tech",
    "Premium",
    Boxes,
    "Browse by type",
    "Product lineup",
    () => import("./nexus/Home"),
  ),
  bloom: entry(
    "Discover collections through round portraits and swipeable shelves.",
    "Beauty & skincare",
    "Premium",
    Flower2,
    "Shop by category",
    "Discover your favourites",
    () => import("./bloom/Home"),
  ),
  terra: entry(
    "Alternate between brand stories and wide product photographs.",
    "Handmade & organic",
    "Premium",
    Leaf,
    "Our collections",
    "From the collection",
    () => import("./terra/Home"),
  ),
  velocity: entry(
    "A campaign-led shop with colour previews and a fast size picker.",
    "Sport & streetwear",
    "Premium",
    ChevronsRight,
    "Shop by category",
    "Shop the line",
    () => import("./velocity/Home"),
  ),
  maison: entry(
    "A collection directory, numbered plates and a quiet catalogue.",
    "Interiors & furniture",
    "Premium",
    Columns3,
    "Collection index",
    "The collection",
    () => import("./maison/Home"),
  ),
  lumiere: entry(
    "A full-screen opening followed by cinematic product chapters.",
    "Luxury & lifestyle",
    "Premium",
    Sparkle,
    "Collections",
    "In focus",
    () => import("./lumiere/Home"),
  ),
};
export function design(id: string) {
  return Object.prototype.hasOwnProperty.call(registry, id)
    ? registry[id as keyof typeof registry]
    : registry.orbit;
}
