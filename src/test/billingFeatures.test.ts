import { expect, it } from "vitest";
import {
  groups,
  planGroups,
  resolveFeature,
  templateCount,
  type PlanContext,
} from "@/components/seller/billing/planFeatures";
import type { PlanOption } from "@/services/api";

const free: PlanOption = {
  id: "free",
  name: "Free",
  price: 0,
  productLimit: 10,
  features: { templateAccess: ["orbit"], whatsappOrdering: true },
};
const basic: PlanOption = {
  id: "basic",
  name: "Basic",
  price: 299,
  productLimit: 100,
  features: { templateAccess: ["orbit", "eclipse", "prism", "relay", "haven", "filigree"], whatsappOrdering: true },
};
const premium: PlanOption = {
  id: "premium",
  name: "Premium",
  price: 699,
  productLimit: null,
  features: { templateAccess: "all", whatsappOrdering: true, premiumTools: true },
};

const rows = groups.flatMap((group) => group.features);
function row(id: string, option: PlanOption, settings: Partial<Omit<PlanContext, "option">> = {}) {
  return resolveFeature(
    rows.find((item) => item.id === id)!,
    {
      option,
      development: true,
      whatsappConfigured: true,
      ...settings,
    },
  );
}

it("uses unique identifiers and derives limits and templates from the selected plan", () => {
  expect(new Set(rows.map((item) => item.id)).size).toBe(rows.length);
  expect(row("limit", premium).text).toBe("Unlimited");
  expect(row("limit", { ...basic, productLimit: 123 }).text).toBe("123");
  expect([free, basic, premium].map(templateCount)).toEqual([1, 6, 17]);
  expect(row("templates", basic).brief).toContain("Orbit, Eclipse, Prism");
});

it("shows only features available to the displayed plan, independent of the active plan", () => {
  const plans = [free, basic, premium].map((option) =>
    planGroups({
      option,
      development: true,
      whatsappConfigured: false,
      support: { plan: "premium", channels: { email: null } },
    }),
  );
  const ids = plans.map((sections) => sections.flatMap((group) => group.features.map((item) => item.id)));
  for (const [index, sections] of plans.entries()) {
    expect(sections.every((group) => group.features.length > 0)).toBe(true);
    expect(sections.some((group) => group.id === "marketing")).toBe(index === 2);
    expect(sections.some((group) => group.name === "Analytics & AI")).toBe(index === 2);
    expect(ids[index]).toContain("email");
    expect(ids[index]).toContain("wa");
    expect(ids[index].includes("chat")).toBe(index > 0);
    expect(ids[index].includes("unlimited-customers")).toBe(index === 2);
    for (const id of ["phone", "reviews", "wishlist", "domain", "payments", "coupons", "copy"]) {
      expect(ids[index].includes(id)).toBe(index === 2);
    }
  }
  expect(ids[1]).toEqual(expect.arrayContaining(ids[0]));
  expect(ids[2]).toEqual(expect.arrayContaining(ids[1]));
});

it("omits unavailable previews and preserves features that need configuration", () => {
  const visible = planGroups({ option: premium, development: false, whatsappConfigured: false }).flatMap(
    (group) => group.features,
  );
  expect(visible.some((item) => item.id === "copy")).toBe(false);
  expect(visible.find((item) => item.id === "wa")?.indicator).toBe("setup");
});

it("keeps ordering and developer contact setup independent", () => {
  expect(row("wa", free).indicator).toBe("included");
  expect(row("wa", basic, { whatsappConfigured: false }).indicator).toBe("setup");
  expect(row("chat", basic, { whatsappConfigured: false }).indicator).toBe("included");
  expect(row("phone", basic).indicator).toBe("locked");
  expect(row("phone", premium).indicator).toBe("included");
  expect(row("email", free, { support: { plan: "free", channels: { email: null } } }).indicator).toBe("setup");
});

it("keeps previews distinct from enabled features and live providers", () => {
  for (const id of ["payments", "domain", "copy", "marketing-copy", "reminders", "bulk-email", "bulk-whatsapp"]) {
    expect(row(id, basic).indicator).toBe("locked");
    expect(row(id, premium).indicator).toBe("preview");
    expect(["setup", "unavailable"]).toContain(row(id, premium, { development: false }).indicator);
  }
  for (const id of ["upi", "razorpay"]) expect(row(id, premium).indicator).toBe("setup");
  expect(row("coupons", premium).indicator).toBe("included");
  expect(row("coupons", { ...premium, features: basic.features }).indicator).toBe("locked");
});
