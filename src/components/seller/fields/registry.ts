import { copyFields, copyPages, type CopyPage, type CopyKey } from "@/lib/storefrontCopy";
import type { WebsiteDraft, HomeSection } from "@/services/api";
import { pages } from "@/pages/storefront/informationPages";
import { previewRow } from "@/lib/previewRows";

export interface FieldInfo {
  id: string;
  title: string;
  help: string;
  example: string;
  page?: CopyPage;
  selector?: string;
  width?: 390 | 1200;
  slide?: string;
  tileSelector?: string;
  missing?: string;
  shortcut?: string;
  // Shared controls (such as a link and its destination) have one primary edit action.
  secondary?: boolean;
}
type Entry = Omit<FieldInfo, "id">;
function visual(
  title: string,
  help: string,
  example: string,
  selector: string,
  page: CopyPage = "home",
  opts: Partial<Entry> = {},
): Entry {
  return { title, help, example, page, selector, ...opts };
}
function note(title: string, help: string, example: string): Entry {
  return { title, help, example };
}
const secondary = { secondary: true };
const imageAlt = (name: string) =>
  note(
    name,
    "Describe what the picture shows for people using a screen reader. This text is usually invisible.",
    "A blue linen shirt with a mandarin collar",
  );
const destination = "Choose where shoppers go after tapping this button. Preview links stay inactive.";
const banner = ".sf-hero";
const title = ".sf-hero-title";
const intro = ".sf-copy .sf-intro p";
const button = ".sf-copy .sf-button";
const image = ".sf-hero .sf-cover img";
const style = "This applies across your site. The outline shows one example.";
const catalogue = " Changes appear on the live product after you save it separately.";
const product = (name: string, help: string, example: string) => note(name, help + catalogue, example);

export const fields = {
  logo: visual(
    "Store logo",
    "Your logo appears wherever the design uses your store mark. Save logo updates it separately from Publish.",
    "A square image with room around the edges",
    ".sf-mark img",
  ),
  logoUrl: visual(
    "Logo URL",
    "Link to a public image. A monogram appears if it cannot load. Use Save logo to update your store.",
    "https://example.com/logo.png",
    ".sf-mark img",
    "home",
    secondary,
  ),
  zoom: note(
    "Zoom",
    "Adjust the crop here, then apply it to preview the logo before saving.",
    "Leave space around your initials",
  ),
  page: note(
    "Edit page",
    "Choose which page’s text you want to change. Switching pages keeps your draft.",
    "Choose Contact to write a welcome message",
  ),
  "hero.enabled": visual(
    "Show banner",
    "Show the main cover and its slides on your homepage.",
    "Turn it off for a catalogue-first layout",
    banner,
    "home",
    secondary,
  ),
  "hero.heading": visual(
    "Headline",
    "This is the main title on your homepage banner.",
    "New cotton collection",
    title,
  ),
  "hero.subheading": visual(
    "Description",
    "Add a short sentence below the main title. Longer text may fold behind Read more.",
    "Light layers for warmer days",
    intro,
  ),
  "hero.alt": imageAlt("Banner image description"),
  "hero.buttonText": visual("Button text", "Tell shoppers what they can do on the banner.", "Shop shirts", button),
  "hero.buttonLink": visual(
    "Button destination",
    destination,
    "For Shop shirts, choose the Shirts category",
    button,
    "home",
    secondary,
  ),
  "hero.textAlignment": visual(
    "Text alignment",
    "Position the banner copy together in the space your design provides.",
    "Center the headline and description",
    ".sf-copy",
    "home",
    secondary,
  ),
  "hero.desktopImage": visual(
    "Desktop banner",
    "Choose a wide cover for larger screens. A product picture may fill an empty banner.",
    "A landscape photo of the collection",
    image,
    "home",
    { width: 1200 },
  ),
  "hero.mobileImage": visual(
    "Mobile banner",
    "Choose a portrait cover for phones. Leave it blank to reuse the main image.",
    "A close-up of the fabric",
    image,
    "home",
    { width: 390 },
  ),
  caption: visual(
    "Banner caption",
    "Add a short label above this design’s headline.",
    "Summer edit",
    ".sf-copy .sf-eyebrow",
  ),
  "announcement.text": visual(
    "Announcement",
    "Put a short notice above the header. Separate rotating messages with |. Preview shows the first.",
    "Free delivery this week",
    ".sf-notice .sf-messages",
  ),
  "announcement.enabled": visual(
    "Show announcement",
    "Control whether the notice appears at the top of your store.",
    "Hide the offer when it ends",
    ".sf-notice",
    "home",
    secondary,
  ),
  "announcement.link": visual(
    "Message link",
    destination,
    "Open your sale collection",
    ".sf-notice .sf-messages a",
    "home",
    secondary,
  ),
  "announcement.backgroundColor": visual(
    "Bar color",
    "Set the background of the notice above the header.",
    "Deep blue",
    ".sf-notice",
    "home",
    secondary,
  ),
  "announcement.textColor": visual(
    "Message color",
    "Set the notice text color. Contrast may adjust for readability.",
    "White on deep blue",
    ".sf-notice .sf-messages",
    "home",
    secondary,
  ),
  primaryColor: visual("Buttons", style, "Use your brand color on the main action", button, "home", secondary),
  secondaryColor: visual(
    "Accent",
    style + " Designs use accents differently.",
    "A soft contrasting tone",
    ".sf-hero .sf-eyebrow, .sf-hero .sf-art",
    "home",
    secondary,
  ),
  backgroundColor: visual("Background", style, "Warm ivory behind the store", ".sf-header", "home", secondary),
  textColor: visual(
    "Text",
    style + " Contrast may adjust automatically.",
    "Dark slate on ivory",
    ".sf-header .sf-mark span",
    "home",
    secondary,
  ),
  headingFont: visual("Headings", style, "A serif for large titles", title, "home", secondary),
  bodyFont: visual(
    "Body text",
    style,
    "A simple typeface for paragraphs",
    intro + ", .sf-footer nav a",
    "home",
    secondary,
  ),
  autoplay: note(
    "Autoplay slides",
    "Let shoppers see slides rotate automatically. The editor pauses rotation so you can inspect one at a time.",
    "Turn on for a seasonal slideshow",
  ),
  slideSeconds: note(
    "Time per slide",
    "Choose how long each slide stays on screen during autoplay on the live site.",
    "6 seconds for a short offer",
  ),
  spotlight: visual(
    "Spotlight product",
    "Choose the item to feature in designs with a spotlight. This keeps the catalogue order intact.",
    "Your best-selling shirt",
    ".sf-spotlight, .sf-spot, .sf-feature, .ec-deck",
    "home",
    { ...secondary, missing: "This layout has no visible spotlight for this selection." },
  ),
  "about.enabled": visual(
    "Show About page",
    "Make your story available once you add content.",
    "Write a short introduction first",
    ".sf-narrative",
    "about",
    secondary,
  ),
  "about.heading": visual(
    "About heading",
    "Title your About page and the story section on Home.",
    "Meet the makers",
    ".sf-narrative h1",
    "about",
  ),
  "about.description": visual(
    "About your store",
    "Introduce what you sell and who it’s for. This can also appear on Home.",
    "We make everyday cotton clothing in Chennai.",
    '[data-about="description"]',
    "about",
  ),
  "about.alt": imageAlt("Story image description"),
  "about.image": visual(
    "Story photo",
    "Show the people or process behind your products.",
    "A photo from your workshop",
    ".sf-narrative img",
    "about",
  ),
  "about.brandStory": visual(
    "Brand story",
    "Tell the longer story of how the business began.",
    "Our first collection started with three handwoven shirts.",
    '[data-about="brandStory"]',
    "about",
  ),
  "about.mission": visual(
    "Mission",
    "Share what matters most to your brand.",
    "We help local weavers reach more customers.",
    '[data-about="mission"]',
    "about",
  ),
  "contact.enabled": visual(
    "Show Contact page",
    "Show a page where shoppers can reach you. Add at least one contact detail.",
    "Add your public support email",
    ".sf-contact-page",
    "contact",
    secondary,
  ),
  "contact.email": visual(
    "Public email",
    "Use an inbox you check regularly. Shoppers can see this address on your Contact page.",
    "hello@example.com",
    '.sf-contact-page a[href^="mailto:"]',
    "contact",
  ),
  "contact.phone": visual(
    "Public phone",
    "Give shoppers a number for store enquiries. Include the country code.",
    "+91 00000 00000",
    '.sf-contact-page a[href^="tel:"]',
    "contact",
  ),
  "contact.address": visual(
    "Business address",
    "Only share an address you want visitors to see.",
    "Anna Nagar, Chennai",
    "[data-contact=address]",
    "contact",
  ),
  "contact.workingHours": visual(
    "Opening hours",
    "Tell shoppers when you are available, including your time zone.",
    "Mon–Sat, 10 am–6 pm IST",
    "[data-contact=hours]",
    "contact",
  ),
  "contact.mapLink": visual(
    "Map URL",
    "Paste a public map link for your shop. The link label is under Page text.",
    "A Google Maps share link",
    "[data-copy=mapLink]",
    "contact",
    secondary,
  ),
  "faq.enabled": visual(
    "Show FAQ page",
    "Share common questions and answers and add an FAQ link in the footer.",
    "Delivery times and returns",
    "[data-copy=faqTitle]",
    "faq",
    secondary,
  ),
  "seo.title": note(
    "Site title",
    "This appears in the browser tab and can appear in search results, outside the page.",
    "Willow Studio | Cotton clothing",
  ),
  "seo.description": note(
    "Search summary",
    "Search engines and shared links may display this short introduction outside the store.",
    "Discover breathable cotton essentials made in Chennai.",
  ),
  "seo.socialSharingImage": note(
    "Sharing photo",
    "Apps may show this picture when someone shares your website link. It does not replace the banner.",
    "A landscape collection photo with your logo",
  ),
  "product.name": product(
    "Product name",
    "Name the item so shoppers recognise it in the grid and on the product page.",
    "Indigo cotton shirt",
  ),
  "product.basePrice": product(
    "Base price (₹)",
    "Set the regular price in rupees. Variant prices apply to specific sizes.",
    "699",
  ),
  "product.description": product(
    "Product description",
    "Describe materials, fit and care on the product page.",
    "Relaxed fit, pure cotton, cold wash",
  ),
  "product.photos": product(
    "Product photos",
    "The first photo is the main listing image. Add other angles after it.",
    "Front, back and fabric close-up",
  ),
  "product.color": product("Color name", "Give this option a clear name on the product page.", "Midnight blue"),
  "product.hex": product("Swatch", "Pick a shade that matches the variant photo.", "Navy blue"),
  "product.variantPhotos": product(
    "Color photos",
    "Show these pictures when a shopper selects this color.",
    "A photo of the navy shirt",
  ),
  "product.size": product("Size", "Name the choice within this color.", "M or 750 ml"),
  "product.stock": product(
    "Stock",
    "Enter the number you can sell in this size. Zero makes this option unavailable.",
    "8",
  ),
  "product.price": product("Price (₹)", "Set what a buyer pays for this specific size and color.", "749"),
  "product.category": product(
    "Category",
    "Group similar products so buyers can filter the shop. Use Manage to add a category.",
    "Shirts",
  ),
  "product.categoryName": note(
    "Category name",
    "Choose a short group name. Category changes are saved separately and can affect existing product filters.",
    "Handmade bags",
  ),
} satisfies Record<string, Entry>;
export type FieldKey = keyof typeof fields;
export function field(key: FieldKey): FieldInfo {
  return { id: key, ...fields[key] };
}

const nav = {
  home: ["Home link", "Return to your homepage", "Home"],
  products: ["Products link", "Open the complete catalogue", "Shop all"],
  about: ["About link", "Open your published story", "Our story"],
  contact: ["Contact link", "Open your contact details", "Get in touch"],
  featured: [
    "Product shelf title",
    "Introduce the featured selection on your homepage",
    "Our favourites",
    ".sf-shelf .sf-row h2",
  ],
  categories: [
    "Category title",
    "Name the group of collections on your homepage",
    "Shop by style",
    ".sf-categories > strong",
  ],
  arrivals: [
    "Arrivals title",
    "Introduce the newest products. This needs at least two products",
    "Just in",
    ".sf-arrivals h2",
  ],
  contactHeading: [
    "Contact invitation",
    "Invite shoppers to contact you on Home and in designs with a footer invitation",
    "Stay connected",
    ".sf-assist h2, [data-invitation]",
  ],
  viewAll: [
    "Browse link",
    "Invite shoppers to open the entire catalogue",
    "See everything",
    ".sf-shelf-actions a, [data-browse-all]",
  ],
  storyLink: ["Story link", "Link from the homepage story to your About page", "Meet us", ".sf-story a"],
  footer: ["Footer note", "Add a short line at the bottom of your store", "Made in Chennai", "[data-footer-note]"],
} as const;
export function navigation(key: keyof typeof nav): FieldInfo {
  const [name, help, example, selector] = nav[key];
  return { id: "labels." + key, ...visual(name, help + ".", example, selector || '[data-nav="' + key + '"]') };
}
const copyHelp: Record<CopyKey, string> = {
  cartLink: "Name the bag link in your header. Narrow headers may show just the icon.",
  menu: "Name the collection menu on designs that include it.",
  browse: "Introduce the collection directory in designs that include one.",
  spotlight: "Title the special product feature on supported designs.",
  featureLink: "Invite shoppers to open a highlighted product where your design shows a link.",
  favourites: "Name the customer favourites shelf. It needs eligible rated products.",
  care: "Introduce the invitation to contact your store on Home.",
  readMore: "Name the link shown when the banner text is too long to fit.",
  catalogTitle: "Title the page that lists your products.",
  catalogIntro: "Welcome shoppers before they browse the full product list.",
  search: "Suggest what shoppers can type in the catalogue search box.",
  allCategories: "Name the filter that shows every category.",
  noResults: "This appears after a search with no matching products.",
  emptyCatalog: "This appears only when the catalogue has no products.",
  quickView: "Name the quick preview action on product cards that include one.",
  backToShop: "Link from the item page back to the catalogue.",
  productNote: "Show one short reminder above the purchase options on every item.",
  details: "Name the product description section on designs that display a heading.",
  specifications: "Title the list of category, colors and sizes where available.",
  addToCart: "Label the action that adds an available option to the cart.",
  buyNow: "Label the direct checkout action when the cart is empty.",
  buyWithCart: "Shown when the shopper already has items in the cart.",
  fullDetails: "This opens the full product from a quick view dialog.",
  recent: "This heading requires a shopper’s browsing history.",
  related: "This appears on the live product page with related products.",
  storyTitle: "Introduce the longer story when you add one under Story & social links.",
  missionTitle: "Title the mission you write under Story & social links.",
  explore: "Invite shoppers to browse products from information pages.",
  contactTitle: "Name the Contact page. This is separate from the invitation on Home.",
  contactIntro: "Tell shoppers how and when you can help.",
  mapLink: "Name the link to your shop once you add a Map URL.",
  faqTitle: "Introduce your questions and answers.",
  faqIntro: "Tell visitors what topics your answers cover.",
  faqLink: "Name the footer link to your FAQ page.",
  cartTitle: "Title the page where shoppers review their basket.",
  cartNote: "Share a short note before shoppers proceed to checkout.",
  emptyCart: "This appears only when the cart is empty.",
  continueShopping: "Label the return link from the cart to your products.",
  viewCart: "This link appears inside the shopping bag drawer on supported designs.",
  checkoutLink: "Invite shoppers with items in the cart to check out.",
  checkoutTitle: "Title the page where buyers provide delivery details.",
  checkoutNote: "Tell shoppers what to expect before they place their order.",
  backToCart: "Let shoppers return to their cart from checkout.",
  contactDetails: "Introduce the buyer’s name and contact fields.",
  deliveryDetails: "Introduce the address fields.",
  summaryTitle: "Title the list of items and totals at checkout.",
  thankYou: "Customers see this message after a successful order. The preview cannot place orders.",
  trackOrder: "This link appears on eligible order confirmations. It needs an actual order.",
};
const copySelectors: Partial<Record<CopyKey, string | null>> = {
  cartLink: ".sf-header .sf-cart",
  menu: ".sf-header .sf-disclosure summary, [data-copy=menu]",
  spotlight:
    ".pr-book em, .ec-deck small, :is([data-template=aurelia],[data-template=velocity],[data-template=lumiere]) .sf-feature small",
  featureLink: ".sf-spot,.pr-inset",
  favourites: ".sf-rated h2",
  care: ".sf-assist small,[data-copy=care]",
  readMore: ".sf-read-more",
  noResults: null,
  buyWithCart: null,
  fullDetails: null,
  recent: null,
  related: null,
  viewCart: null,
  thankYou: null,
  trackOrder: null,
  productNote: ".sf-purchase .sf-page-note",
  addToCart: ".sf-add:not(:disabled)",
  buyNow: ".sf-direct",
  explore: ".sf-info .sf-continue",
  checkoutTitle: ".co-page h1",
  checkoutNote: ".co-page .sf-page-note",
  backToCart: ".co-back",
  details: ".sf-accordion:has(.sf-description) > summary",
  catalogIntro: "[data-copy=catalogIntro]",
  search: "[data-copy=search]",
};
export const pageFields = Object.entries(copyFields).flatMap(([page, values]) =>
  Object.entries(values).map(([id, [name, hint]]): FieldInfo => {
    const key = id as CopyKey;
    const selector = copySelectors[key];
    return {
      id: "labels." + key,
      title: name,
      help: copyHelp[key],
      example: hint,
      page: page as CopyPage,
      selector: selector === null ? undefined : selector || '[data-copy="' + key + '"]',
    };
  }),
);
export function pageField(key: string) {
  return pageFields.find((f) => f.id === "labels." + key)!;
}
export function benefit(i: number): FieldInfo {
  return {
    id: "benefit." + i,
    ...visual(
      "Benefit " + (i + 1),
      "Show a short reason to shop with you below this design’s banner.",
      "Ships in two days",
      '[data-benefit="' + i + '"]',
    ),
  };
}
export function social(key: string): FieldInfo {
  return {
    id: "social." + key,
    ...visual(
      key,
      "Add the full public address of your profile for the footer.",
      "https://example.com/your-store",
      '[data-social="' + CSS.escape(key) + '"]',
    ),
  };
}
const targets: Record<HomeSection, string> = {
  hero: banner,
  categories: ".sf-categories",
  featuredProducts: ".sf-shelf",
  newArrivals: ".sf-arrivals",
  promotionalBanners: ".sf-editions",
  about: ".sf-story",
  contact: ".sf-assist, [data-home-contact]",
};
export function section(key: HomeSection, name: string): FieldInfo {
  return {
    id: "section." + key,
    ...visual(
      name,
      "Show or hide this section on Home. Use the arrows to move it. Empty sections stay hidden.",
      "Move featured products above collections",
      targets[key],
      "home",
      secondary,
    ),
  };
}
export function featured(id: string, name: string): FieldInfo {
  return {
    id: "featured." + id,
    ...visual(
      name,
      "Choose items for the featured shelf and use arrows to set the order. Leave all unchecked for automatic selection.",
      "Put your best seller first",
      '.sf-shelf [data-item="' + CSS.escape(id) + '"]',
      "home",
      {
        ...secondary,
        missing: "This product is outside the visible selection. Check the product and its position in the shelf.",
      },
    ),
  };
}
export function collection(name: string, key: "show" | "name" | "image" | "alt"): FieldInfo {
  const selector = '[data-collection="' + CSS.escape(name) + '"]';
  const definitions = {
    show: visual(
      name,
      "Include this collection on Home. At least one product must use this category.",
      "Shirts",
      selector,
      "home",
      secondary,
    ),
    name: visual(
      "Collection name",
      "Display a new name on this card without renaming the product category.",
      "Summer shirts",
      selector,
    ),
    image: visual(
      "Collection photo",
      "Choose an image for this collection card.",
      "A group of folded shirts",
      selector + " img",
    ),
    alt: imageAlt("Collection image description"),
  };
  return { id: "collection." + key + "." + name, ...definitions[key] };
}
export function promotion(
  row: object,
  index: number,
  key: "heading" | "description" | "image" | "alt" | "buttonText" | "buttonLink",
): FieldInfo {
  const slide = previewRow(row);
  const action = ".sf-copy .sf-button";
  const tile = '[data-promotion="' + slide + '"] ';
  const tileSelector =
    tile +
    { heading: "h2", description: "p", image: "img", buttonText: "span", buttonLink: "span", alt: "img" }[key];
  const targets = {
    heading: visual(
      "Slide title",
      "Introduce the offer on this promotion.",
      "Summer sale",
      title + ", " + tileSelector,
    ),
    description: visual(
      "Slide copy",
      "Explain this promotion in one sentence.",
      "Save on cotton shirts this weekend",
      intro + ", " + tileSelector,
    ),
    image: visual(
      "Slide photo",
      "Choose a picture for this offer.",
      "Folded cotton shirts",
      image + ", " + tileSelector,
    ),
    buttonText: visual(
      "Action label",
      "Name this promotion’s button.",
      "Shop the sale",
      action + ", " + tileSelector,
    ),
    buttonLink: visual(
      "Action link",
      destination,
      "Open the sale collection",
      action + ", " + tileSelector,
      "home",
      secondary,
    ),
    alt: imageAlt("Slide image description"),
  };
  const entry = targets[key];
  return {
    id: "promotion." + key + "." + slide,
    ...entry,
    slide,
    tileSelector,
    title: entry.title + " · Promotion " + (index + 1),
  };
}
export function question(row: object, i: number, key: "question" | "answer"): FieldInfo {
  const id = previewRow(row);
  const answer = key === "answer";
  return {
    id: "faq." + key + "." + id,
    ...visual(
      (answer ? "Answer" : "Question") + " " + (i + 1),
      answer
        ? "Give one clear answer. The preview expands this question for you."
        : "Use the same words a shopper would use.",
      answer ? "We ship within two business days." : "When will my order ship?",
      '[data-question="' + id + '"] ' + (answer ? "p" : "summary"),
      "faq",
    ),
  };
}
export function policy(path: (typeof pages)[number][1], key: "enabled" | "heading" | "content"): FieldInfo {
  const name = copyPages[path];
  const entry = {
    enabled: visual(
      name,
      "Show this page in the footer when it has content.",
      "Add the policy text before publishing",
      "[data-policy=heading]",
      path,
      secondary,
    ),
    heading: visual(
      name + " title",
      "Name this policy on its page and in the footer.",
      name + " policy",
      "[data-policy=heading]",
      path,
    ),
    content: visual(
      name + " content",
      "Describe the rules your store follows in plain language.",
      "Include how shoppers can contact you about " + name.toLowerCase(),
      "[data-policy=content]",
      path,
    ),
  };
  return { id: "policy." + path + "." + key, ...entry[key] };
}

// A hidden section is a navigation suggestion, never a reason to edit the draft.
export function resolveField(info: FieldInfo, d: WebsiteDraft, count: number): FieldInfo {
  const { id, page, slide } = info;
  const missing = (message: string, shortcut?: string) => ({
    ...info,
    selector: undefined,
    missing: message,
    shortcut,
  });
  const h = d.homepage;
  if (id === "hero.subheading" && d.hero.enabled && !d.hero.subheading)
    return missing("Type a description to see it below the headline.");
  if (id === "labels.footer" && !d.labels.footer)
    return missing("Type a footer note to see it at the bottom of the store.");
  if (id === "labels.storyTitle" && d.about.enabled && !d.about.brandStory)
    return missing("Add your brand story first.", "about.brandStory");
  if (id === "labels.missionTitle" && d.about.enabled && !d.about.mission)
    return missing("Write your mission first.", "about.mission");
  if (id === "spotlight" && count) {
    if (d.template === "vista") return { ...info, selector: ".sf-spotlight" };
    if (["filigree", "halftone", "haven"].includes(d.template)) return { ...info, selector: ".sf-feature" };
    if (d.template === "relay")
      return missing(
        "The selected product can supply the banner photo if the cover is empty and the product has a photo.",
      );
    return missing("This design does not use a manually selected spotlight. Choose a featured product below.");
  }
  if (id === "labels.browse" && d.template === "maison") return { ...info, page: "products" };
  if (id === "labels.browse" && !["lumiere", "terra"].includes(d.template))
    return missing("This design has no visible collection introduction in the draft.");
  if (id === "labels.allCategories" && !count) return missing("Add a product with a category first.");
  if (id === "labels.emptyCatalog" && count)
    return missing("This message appears only when your catalogue is empty.");
  if (id === "labels.emptyCart" && count)
    return missing("This message appears when the basket is empty. The preview includes a sample item.");
  if (id === "labels.favourites") return missing("This shelf requires customer ratings on your live store.");
  if (id === "labels.readMore" && d.hero.enabled)
    return { ...info, missing: "The banner fits without a Read more link at this width." };
  if (id === "labels.mapLink" && !d.contact.mapLink && d.contact.enabled)
    return missing("Add a public Map URL first.", "contact.mapLink");
  if (slide) {
    const row = h.promotionalBanners.find((b) => previewRow(b) === slide);
    if (!row) return missing("This promotion has been removed.");
    if (!h.showPromotionalBanners) return missing("Promotions are hidden.", "section.promotionalBanners");
    const key = id.split(".")[1];
    if (
      (key === "image" && !row.image) ||
      (key === "heading" && !row.heading) ||
      (!row.image && !row.heading && !row.description)
    )
      return missing("Add content to this promotion to see it here.");
    if (!d.hero.enabled || (!row.image && !row.heading)) return { ...info, selector: info.tileSelector };
  }
  if (
    id.startsWith("hero.") ||
    id === "caption" ||
    id.startsWith("benefit.") ||
    id === "labels.readMore" ||
    id === "section.hero"
  ) {
    if (!d.hero.enabled) return missing("The homepage banner is hidden.", "hero.enabled");
    if ((info.width === 390 && !d.hero.mobileImage) || (info.width === 1200 && !d.hero.desktopImage))
      return missing("Choose a photo to preview this banner. Your design currently uses its fallback.");
  }
  if (id.startsWith("announcement.") && (!d.announcement.enabled || !d.announcement.text))
    return missing(
      "Add a message and show the announcement.",
      d.announcement.text ? "announcement.enabled" : "announcement.text",
    );
  if (page === "about" || ["labels.about", "labels.storyLink", "section.about"].includes(id)) {
    if (!d.about.enabled) return missing("The About page is hidden.", "about.enabled");
    if (!(d.about.description || d.about.brandStory || d.about.mission))
      return missing("Add your store introduction first.", "about.description");
  }
  if (
    page === "contact" ||
    ["labels.contact", "labels.contactHeading", "labels.care", "section.contact"].includes(id)
  ) {
    if (!d.contact.enabled) return missing("The Contact page is hidden.", "contact.enabled");
    if (!(d.contact.address || d.contact.email || d.contact.phone || d.contact.workingHours || d.contact.mapLink))
      return missing("Add a contact detail first.", "contact.email");
  }
  if (id === "labels.contactHeading" && !h.showContactSection)
    return {
      ...info,
      missing: "The home invitation is hidden. Some designs still show a footer link.",
      shortcut: "section.contact",
    };
  if (page === "faq" && (!d.faq.enabled || !d.faq.items.length))
    return missing("Enable FAQs and add a question.", "faq.enabled");
  const p = pages.find(([, path]) => page === path);
  if (p && !d.policies[p[0]].enabled) return missing("This policy is hidden.", "policy." + page + ".enabled");
  if (p && !d.policies[p[0]].content) return missing("Add your policy text first.", "policy." + page + ".content");
  if (id === "labels.arrivals" || id === "section.newArrivals") {
    if (!h.showNewArrivals) return missing("New arrivals are hidden.", "section.newArrivals");
    if (count < 2) return missing("New arrivals need two products.");
  }
  if (
    (id.startsWith("collection.") || id === "labels.categories" || id === "section.categories") &&
    !h.showCategories
  )
    return missing("Collections are hidden.", "section.categories");
  if (
    (id.startsWith("featured.") || ["labels.featured", "section.featuredProducts"].includes(id)) &&
    !h.showFeaturedProducts
  )
    return missing("The featured shelf is hidden.", "section.featuredProducts");
  if (!count && (page === "product" || id === "spotlight" || id.startsWith("collection.")))
    return missing("Add a product to preview this setting.");
  if (!h.showContactSection && (id === "labels.care" || id === "section.contact"))
    return missing("The contact invitation on Home is hidden.", "section.contact");
  if (!h.showAboutSection && (id === "labels.storyLink" || id === "section.about"))
    return missing("The story on Home is hidden.", "section.about");
  if (id === "section.promotionalBanners" && !h.showPromotionalBanners)
    return missing("Promotions are hidden.", "section.promotionalBanners");
  return info;
}
