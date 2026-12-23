import { expect, it } from "vitest";
import { publicDocument } from "../../information/publicPages";
import { informationPages, supportEmail } from "@/lib/platformPages";
import config from "../../storefront-host/vercel.json";

it("makes platform information readable without a login or JavaScript and preserves tenant routes", () => {
  const rule = config.rewrites.find(item => item.destination === "/:page.html");
  expect(rule?.has).toEqual([{ type: "host", value: "techvstore.vercel.app" }]);
  for (const key of Object.keys(informationPages) as Array<keyof typeof informationPages>) {
    expect(rule?.source).toMatch(new RegExp("[(|]" + key + "[|)]"));
    const html = publicDocument(key);
    expect(html).toContain("<h1>" + informationPages[key] + "</h1>");
    expect(html).toContain('href="/' + key + '" aria-current="page"');
    expect(html).toContain('href="/pricing"');
    expect(html).toContain("mailto:" + supportEmail);
    expect(html).not.toMatch(/<script|{{email}}/);
  }
});

it("states the first-payment window and distinguishes store orders and test payments", () => {
  expect(publicDocument("contact")).toContain("Chennai, Tamil Nadu, India");
  expect(publicDocument("privacy")).toContain("Google");
  const policy = publicDocument("refunds");
  expect(policy).toContain("within 7 days of your first paid TechVStore subscription payment");
  expect(policy).toContain("Orders from independent stores");
  expect(policy).toContain("test or simulation");
});
