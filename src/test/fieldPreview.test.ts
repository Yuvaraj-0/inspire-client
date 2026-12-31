import { describe, it, expect } from "vitest";
import { copyFields } from "@/lib/storefrontCopy";
import { previewRow, updateRow } from "@/lib/previewRows";
import {
  field,
  navigation,
  pageFields,
  policy,
  promotion,
  question,
  resolveField,
} from "@/components/seller/fields/registry";
import type { WebsiteDraft } from "@/services/api";

function draft() {
  return {
    template: "orbit",
    hero: { enabled: true, mobileImage: "", desktopImage: "" },
    homepage: { showContactSection: true, showPromotionalBanners: true, promotionalBanners: [] },
    faq: { enabled: true, items: [] },
    contact: { enabled: true, email: "hello@example.com" },
    policies: { shippingPolicy: { enabled: false, content: "" } },
  } as WebsiteDraft;
}
describe("Website editor guidance", () => {
  it("covers every copy control exactly once and distinguishes invisible confirmation copy", () => {
    const keys = Object.values(copyFields).flatMap((fields) => Object.keys(fields).map((key) => "labels." + key));
    expect(pageFields.map((f) => f.id).sort()).toEqual(keys.sort());
    for (const info of pageFields) {
      expect(info.help.length).toBeGreaterThan(10);
      expect(info.example).toBeTruthy();
      expect(info.page).toBeTruthy();
    }
    expect(pageFields.find((f) => f.id === "labels.thankYou")?.selector).toBeUndefined();
    expect(pageFields.find((f) => f.id === "labels.trackOrder")?.selector).toBeUndefined();
    expect(field("seo.title").selector).toBeUndefined();
    expect(field("product.stock").selector).toBeUndefined();
  });
  it("keeps image devices and contact fields separate", () => {
    expect(field("hero.mobileImage").width).toBe(390);
    expect(field("hero.desktopImage").width).toBe(1200);
    expect(navigation("contactHeading").page).toBe("home");
    expect(pageFields.find((f) => f.id === "labels.contactTitle")?.page).toBe("contact");
    expect(field("contact.email").selector).toContain("mailto:");
    expect(field("hero.buttonLink").selector).toBe(field("hero.buttonText").selector);
    expect(field("hero.heading").selector).not.toBe(field("hero.subheading").selector);
  });
  it("never enables hidden content or invents a preview result", () => {
    const d = draft();
    d.hero.enabled = false;
    d.contact.enabled = false;
    const saved = JSON.stringify(d);
    for (const [setting, shortcut] of [
      [field("hero.heading"), "hero.enabled"],
      [navigation("contactHeading"), "contact.enabled"],
      [policy("shipping-policy", "content"), "policy.shipping-policy.enabled"],
    ] as const) {
      const result = resolveField(setting, d, 0);
      expect(result.selector).toBeUndefined();
      expect(result.shortcut).toBe(shortcut);
    }
    expect(resolveField(field("spotlight"), d, 0).selector).toBeUndefined();
    expect(JSON.stringify(d)).toBe(saved);
  });
  it("keeps identities private and stable across duplicate rows, updates and reordering", () => {
    const d = draft();
    const a = { heading: "Sale", image: "", description: "", buttonLink: "", buttonText: "" };
    const b = { ...a };
    d.homepage.promotionalBanners = [a, b];
    const target = promotion(b, 1, "heading");
    expect(target.slide).not.toBe(previewRow(a));
    const next = updateRow(b, { heading: "New collection" });
    d.homepage.promotionalBanners = [next, a];
    expect(promotion(next, 0, "heading").id).toBe(target.id);
    expect(resolveField(target, d, 1).selector).toContain(".sf-hero-title");
    expect(JSON.stringify(d)).not.toContain(target.slide);
    d.homepage.promotionalBanners = [a];
    expect(resolveField(target, d, 1).selector).toBeUndefined();
    const q = { question: "Returns?", answer: "" };
    expect(question(q, 1, "answer").id).toBe(question(updateRow(q, { answer: "Call us" }), 0, "answer").id);
  });
});
