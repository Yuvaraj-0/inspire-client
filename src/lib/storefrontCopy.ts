import { pages } from "@/pages/storefront/informationPages";

// The first value is the editor label. The second is a hint, since individual
// themes may supply a different default until the seller overrides it.
export const copyFields = {
  home: {
    cartLink: ["Cart link", "Cart"],
    menu: ["Collection menu", "Collections"],
    browse: ["Collection introduction", "Browse the collections"],
    spotlight: ["Spotlight title", "Spotlight"],
    featureLink: ["Spotlight link", "View product"],
    favourites: ["Customer picks", "Customer favourites"],
    care: ["Contact caption", "Customer care"],
    readMore: ["Long banner link", "Read more"],
  },
  products: {
    catalogTitle: ["Catalogue heading", "All products"],
    catalogIntro: ["Catalogue introduction", "Introduce the collection", 320],
    search: ["Search prompt", "Search products"],
    allCategories: ["All categories option", "All categories"],
    noResults: ["No search results", "No matching products."],
    emptyCatalog: ["Empty catalogue", "No products are available yet.", 160],
    quickView: ["Product card action", "Quick view"],
  },
  product: {
    backToShop: ["Shop link", "Back to shop"],
    productNote: ["Note on every product", "Size guide, materials or dispatch times", 320],
    details: ["Description heading", "Product details"],
    specifications: ["Specifications heading", "Specifications"],
    addToCart: ["Add button", "Add to cart"],
    buyNow: ["Buy button", "Buy now"],
    buyWithCart: ["Buy button with items in cart", "Buy now with cart"],
    fullDetails: ["Full details link", "Full product details"],
    recent: ["Recent products heading", "Recently viewed"],
    related: ["Related products heading", "You might also like"],
  },
  about: {
    storyTitle: ["Brand story heading", "Our story"],
    missionTitle: ["Mission heading", "Our mission"],
    explore: ["Shopping link on information pages", "Explore products"],
  },
  contact: {
    contactTitle: ["Contact page heading", "Contact us"],
    contactIntro: ["Contact introduction", "Tell shoppers how to get in touch", 320],
    mapLink: ["Map link text", "View map"],
  },
  faq: {
    faqLink: ["FAQ link", "FAQs"],
    faqTitle: ["FAQ heading", "Frequently asked questions"],
    faqIntro: ["FAQ introduction", "Help shoppers find the right answer", 320],
  },
  cart: {
    cartTitle: ["Cart heading", "Your cart"],
    cartNote: ["Cart message", "Add a message about packing or delivery", 320],
    emptyCart: ["Empty cart message", "Your cart is empty."],
    continueShopping: ["Continue link", "Continue shopping"],
    viewCart: ["Cart drawer link", "View cart"],
    checkoutLink: ["Checkout button", "Checkout"],
  },
  checkout: {
    backToCart: ["Cart return link", "Back to cart"],
    checkoutTitle: ["Checkout heading", "Checkout"],
    checkoutNote: ["Checkout message", "Delivery or collection information", 320],
    contactDetails: ["Contact section", "Contact details"],
    deliveryDetails: ["Delivery section", "Delivery details"],
    summaryTitle: ["Order summary heading", "Order summary"],
    thankYou: ["After the order", "Optional thank-you message below the confirmation", 320],
    trackOrder: ["Tracking link", "Track order"],
  },
} as const;

type PolicyPath = (typeof pages)[number][1];
export type CopyPage = keyof typeof copyFields | PolicyPath;
export const copyPages = {
  home: "Home", products: "Products", product: "Product details", about: "About",
  contact: "Contact", faq: "FAQs", cart: "Cart", checkout: "Checkout",
  ...Object.fromEntries(pages.map(([, path, title]) => [path, title])) as Record<PolicyPath, string>,
} satisfies Record<CopyPage, string>;
export type CopyKey = { [P in keyof typeof copyFields]: keyof typeof copyFields[P] }[keyof typeof copyFields];

export function isPolicyPage(page: CopyPage): page is PolicyPath {
  return pages.some(([, path]) => path === page);
}
