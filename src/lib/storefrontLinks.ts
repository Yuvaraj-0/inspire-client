import type { ApiProduct, PublicWebsite } from "@/services/api";
import { pages } from "@/pages/storefront/informationPages";

// A collection or product can disappear between publication and a page visit.
// Match the same store-scoped list used for the product grid.
export function destinationResolver(products: Pick<ApiProduct, "id" | "category">[], site: PublicWebsite) {
  const ids = new Set(products.map((p) => p.id));
  const categories = new Set(products.map((p) => p.category.toLowerCase()));
  return (link: string) => {
    if (link.startsWith("/products/") && !ids.has(link.slice(10))) return "";
    if (link.startsWith("/products?")) {
      const category = new URLSearchParams(link.split("?")[1]).get("category") || "";
      if (!categories.has(category.toLowerCase())) return "";
    }
    const { about, contact, faq, policies } = site;
    if (link === "/about" && !(about?.enabled && (about.description || about.mission || about.brandStory)))
      return "";
    if (
      link === "/contact" &&
      !(
        contact?.enabled &&
        (contact.phone || contact.email || contact.address || contact.mapLink || contact.workingHours)
      )
    )
      return "";
    if (link === "/faq" && !(faq?.enabled && faq.items.length)) return "";
    const policy = pages.find(([, path]) => link === "/" + path);
    if (policy && !(policies?.[policy[0]]?.enabled && policies[policy[0]]?.content)) return "";
    return link;
  };
}
