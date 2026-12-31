import { describe, expect, it } from "vitest";
import { findStep, tours, type Walkthrough } from "@/components/seller/guide/walkthroughs";
import { localAnswer } from "@/components/seller/guide/topics";
import type { GuideTopic } from "@/services/api";

const topics = ["create", "product", "website", "checkout", "share"].map(id => ({id})) as GuideTopic[];
function target(question: string, tour: Walkthrough, available = tour.steps.map((_, i) => i)) {
  const index = findStep(question, tour, available);
  return index === undefined ? undefined : tour.steps[index][1];
}

describe("Seller help", () => {
  it("points only to available size and stock controls", () => {
    const tour = tours.editor;
    const available = tour.steps.flatMap(([selector], i) =>
      /swatch|color-photos|size/.test(selector) ? [] : [i]);
    expect(target("How do I add size and stock?", tour, available)).toBe("Add a color or variant");
    expect(target("How do I add size and stock?", tour)).toBe("Set size, stock and price");
    expect(target("What is a swatch?", tour)).toBe("Match the color swatch");
    expect(target("How can I add categories?", tour)).toBe("Choose a category");
  });
  it("points sellers to specific pages and the correct fields", () => {
    expect(target("How can I add a product?", tours.website)).toBe("Add products in the template");
    expect(target("upload my banner image", tours.website)).toBe("Upload the banner images");
    expect(target("what to write on my about page", tours.website)).toBe("Introduce your business");
    expect(target("change the contact page", tours.website)).toBe("Publish contact details");
    expect(target("where is my return policy", tours.website)).toBe("Explain returns");
    expect(target("KYC status", tours.payments)).toBe("Follow the verification");
    expect(target("How do I complete KYC?", tours.payments)).toBe("Complete KYC");
    expect(target("Razorpay bank verification", tours.payments)).toBe("Add or change your bank");
    const beforeConnect = tours.payments.steps.flatMap(([selector], i) => selector.includes(".rz-verification") ? [] : [i]);
    expect(target("Add a settlement bank", tours.payments, beforeConnect)).toBe("Connect your account");
    const premium = [...topics, { id: "payments" } as GuideTopic];
    expect(localAnswer("What is my KYC status?", premium).topic?.id).toBe("payments");
    expect(localAnswer("Change bank details", topics).message).toMatch(/Premium/);
  });
  it("does not expose order steps before a purchase or describe upgrades as active", () => {
    expect(localAnswer("Where is my courier?", topics).message).toMatch(/first purchase/);
    expect(localAnswer("How do I send bulk email?", topics).message).toMatch(/Premium/);
    expect(localAnswer("Why use categories?", topics).message).toMatch(/Manage categories/);
    expect(localAnswer("Show my preview", topics).topic?.id).toBe("share");
    expect(localAnswer("How to change billing?", topics).message).toMatch(/Billing/);
  });
  it("offers useful shortcuts even when a plan has no remote guides", () => {
    expect(localAnswer("Help me add a product", []).shortcut?.to).toBe("/dashboard/products?new=1");
    expect(localAnswer("How do I turn off the bot?", []).shortcut?.to).toBe("/dashboard/settings");
    expect(localAnswer("How do I preview my website?", []).shortcut?.to).toBe("/dashboard/website");
    expect(localAnswer("Show orders", []).message).toMatch(/first purchase/);
    expect(target("Hide assistant", tours.settings)).toMatch(/show or hide/i);
    expect(target("Switch pages", tours.preview)).toBe("Switch pages");
  });
  it("provides an addressable control and helpful explanation at every step", () => {
    for (const tour of Object.values(tours)) {
      const names = new Set<string>();
      for (const [selector, title, tip] of tour.steps) {
        expect(names.has(title)).toBe(false);
        names.add(title);
        expect(selector).not.toBe("");
        expect(tip.length).toBeGreaterThan(30);
      }
    }
  });
});
