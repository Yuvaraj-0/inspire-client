import {PolicyDetails} from "@/returns/policy";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Plus } from "lucide-react";
import { useEffect } from "react";
import type { HomeProps } from "@/components/storefront/templates/registry";
import { imageOf, minimum } from "@/components/storefront/templates/presentation";
import { useShop } from "./Storefront";

import { previewRow } from "@/lib/previewRows";
import { pages } from "./informationPages";
export function FurtherLinks({ shop }: { shop: HomeProps }) {
  const { faq, policies, features, socialLinks } = shop.website;
  const root = "/s/" + shop.store.slug;
  return (
    <div className="sf-width sf-further">
      {faq?.enabled && faq.items.length > 0 && <Link data-copy="faqLink" to={root + "/faq"}>{shop.website.labels?.faqLink || "FAQs"}</Link>}
      {pages.map(
        ([key, path, title]) =>
          policies?.[key]?.enabled &&
          policies[key]?.content && (
            <Link key={key} to={root + "/" + path}>
              {policies[key]?.heading || title}
            </Link>
          ),
      )}
      {features?.premiumTools && <Link to={root + "/account/settings"}>Offer preferences</Link>}
      {Object.entries(socialLinks || {}).map(
        ([label, url]) =>
          url && (
            <a data-social={label} key={label} target="_blank" rel="noopener noreferrer" href={url}>
              {label} <ArrowUpRight size={14} />
            </a>
          ),
      )}
    </div>
  );
}

export function StoreDetails({ previewPath }: { previewPath?: string } = {}) {
  const {
    root,
    store,
    website: { about, contact, faq, policies, labels, returns },
  } = useShop();
  const { pathname } = useLocation();
  const path = previewPath || pathname.split("/").filter(Boolean).pop();
  const page = pages.find(([, slug]) => slug === path);
  const policy = page && policies?.[page[0]];
  return (
    <section className="sf-info sf-section">
      <small className="sf-overline">{store.name}</small>
      {path === "about" && about?.enabled && (about.description || about.mission || about.brandStory) ? (
        <div className="sf-narrative">
          <div>
            <h1>{about.heading || "About us"}</h1>
            {about.description && <p data-about="description">{about.description}</p>}
          </div>
          {about.image && <img src={about.image} alt={about.alt || ""} />}
          {about.brandStory && (
            <div>
              <h2 data-copy="storyTitle">{labels?.storyTitle || "Our story"}</h2>
              <p data-about="brandStory">{about.brandStory}</p>
            </div>
          )}
          {about.mission && (
            <div>
              <h2 data-copy="missionTitle">{labels?.missionTitle || "Our mission"}</h2>
              <p data-about="mission">{about.mission}</p>
            </div>
          )}
        </div>
      ) : path === "contact" &&
        contact?.enabled &&
        (contact.phone || contact.email || contact.address || contact.mapLink || contact.workingHours) ? (
        <div className="sf-contact-page">
          <h1 data-copy="contactTitle">{labels?.contactTitle || "Contact us"}</h1>
          {labels?.contactIntro && <p className="sf-page-note" data-copy="contactIntro">{labels.contactIntro}</p>}
          <div>
            {contact.email && (
              <a href={"mailto:" + contact.email}>
                {contact.email} <ArrowUpRight />
              </a>
            )}
            {contact.phone && (
              <a href={"tel:" + contact.phone}>
                {contact.phone} <ArrowUpRight />
              </a>
            )}
            {contact.address && <p data-contact="address">{contact.address}</p>}
            {contact.workingHours && <p data-contact="hours">{contact.workingHours}</p>}
            {contact.mapLink && (
              <a data-copy="mapLink" href={contact.mapLink} rel="noreferrer" target="_blank">
                {labels?.mapLink || "View map"} <ArrowUpRight />
              </a>
            )}
          </div>
        </div>
      ) : path === "faq" && faq?.enabled && faq.items.length ? (
        <>
          <h1 data-copy="faqTitle">{labels?.faqTitle || "Frequently asked questions"}</h1>
          {labels?.faqIntro && <p className="sf-page-note" data-copy="faqIntro">{labels.faqIntro}</p>}
          {faq.items.map((item, i) => (
            <details key={previewPath ? previewRow(item) : i} data-question={previewPath ? previewRow(item) : undefined}>
              <summary>
                {item.question}
                <Plus size={20} />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </>
      ) : policy?.enabled && policy.content ? (
        <>
          <h1 data-policy="heading">{policy.heading || page?.[2]}</h1>
          {path==="return-policy"&&<PolicyDetails policy={returns}/>}
          <p data-policy="content">{policy.content}</p>
        </>
      ) : previewPath ? (
        <p className="sf-page-note">
          {page ? `Enable ${page[2]} and add the policy text in FAQs & policies to preview it here.` :
            path === "faq" ? "Enable the FAQ page and add a question in FAQs & policies." :
            path === "contact" ? "Add your contact details and select Show Contact page in About & contact." :
            "Add your store description and select Show About page in About & contact."}
        </p>
      ) : (
        <>
          <h1>Page unavailable</h1>
          <Link to={root}>{labels?.backToShop || "Back to store"}</Link>
        </>
      )}
      <Link className="sf-continue" to={root + "/products"}>
        {labels?.explore || "Explore products"} →
      </Link>
    </section>
  );
}

export function StoreMetadata({ shop }: { shop: HomeProps }) {
  const { store, website, products } = shop;
  const { pathname } = useLocation();
  const path = pathname.slice(("/s/" + store.slug).length).replace(/\/$/, "");
  const product = products.find((p) => path === "/products/" + p.id);
  const seo = website.seo;
  useEffect(() => {
    const old = document.title;
    const cleanup: (() => void)[] = [];
    const url = location.origin + location.pathname;
    const page = pages.find(([, slug]) => path === "/" + slug);
    const label = product?.name || page?.[2] || path.slice(1).split("/")[0];
    const title = label
      ? label.charAt(0).toUpperCase() + label.slice(1) + " · " + store.name
      : seo?.title || store.name;
    document.title = title;
    function metadata(attr: string, key: string, value: string) {
      const node =
        document.head.querySelector<HTMLMetaElement>("meta[" + attr + '="' + key + '"]') ||
        document.createElement("meta");
      const before = node.content;
      const inserted = !node.isConnected;
      node.setAttribute(attr, key);
      node.content = value;
      if (inserted) document.head.append(node);
      cleanup.push(() => {
        if (inserted) node.remove();
        else node.content = before;
      });
    }
    const summary = (
      product?.description ||
      seo?.description ||
      website.about?.description ||
      (website.identity?.hideBranding && website.identity.footer) ||
      store.name
    ).slice(0, 320);
    const image =
      (product && imageOf(product)) ||
      seo?.socialSharingImage ||
      website.hero?.desktopImage ||
      store.logo ||
      "";
    metadata("name", "description", summary);
    metadata("name", "author", store.name);
    metadata("property", "og:site_name", store.name);
    metadata("property", "og:title", title);
    metadata("property", "og:description", summary);
    metadata("property", "og:image", image);
    metadata("property", "og:url", url);
    metadata("property", "og:type", product ? "product" : "website");
    metadata("name", "twitter:title", title);
    metadata("name", "twitter:description", summary);
    metadata("name", "twitter:image", image);
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = url;
    document.head.append(canonical);
    const data = document.createElement("script");
    if (product) {
      const prices = product.variants.flatMap((v) => v.sizes.map((s) => s.price));
      data.type = "application/ld+json";
      data.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        image: image || undefined,
        description: summary,
        url,
        offers: prices.length
          ? {
              "@type": "AggregateOffer",
              priceCurrency: "INR",
              lowPrice: minimum(product),
              highPrice: Math.max(...prices),
              offerCount: prices.length,
            }
          : { "@type": "Offer", url, priceCurrency: "INR", price: product.basePrice },
      });
      document.head.append(data);
    }
    return () => {
      cleanup.forEach((fn) => fn());
      document.title = old;
      canonical.remove();
      data.remove();
    };
  }, [store, website, product, path, seo]);
  return null;
}
