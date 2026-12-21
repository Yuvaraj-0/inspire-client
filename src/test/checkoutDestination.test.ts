import { expect, it } from "vitest";
import { authDestination, authPage, rememberGoogleDestination, takeGoogleDestination } from "@/lib/authDestination";

it("returns to Studio through registration and Google but rejects other query strings", () => {
  const target = "/dashboard/website?collection=studio";
  const page = new URL(authPage("/signup", target), "https://shop.example");
  rememberGoogleDestination(page.searchParams.get("returnTo")!);
  expect(takeGoogleDestination()).toBe(target);
  expect(authDestination(target + "&next=https://example.org")).toBe("/");
});

it("preserves campaign pages and only a store cart with a valid recovery token", () => {
  const resume = "/s/linen/cart?resume=" + "a".repeat(48);
  for (const target of [resume, "/dashboard/marketing/email", "/dashboard/marketing/whatsapp"]) {
    expect(new URL(authPage("/signin", target), "https://shop.example").searchParams.get("returnTo")).toBe(target);
    rememberGoogleDestination(target);
    expect(takeGoogleDestination()).toBe(target);
  }
  expect(authDestination(resume + "&returnTo=//example.org")).toBe("/");
  expect(authDestination(resume.slice(0, -1))).toBe("/");
});

it("keeps the store checkout through sign-in, registration and a one-time Google return", () => {
  const target = "/s/linen-house/checkout";
  expect(authPage("/signin", target)).toBe("/signin?returnTo="+target);
  expect(authPage("/signup", target)).toBe("/signup?returnTo="+target);
  rememberGoogleDestination(target);
  expect(takeGoogleDestination()).toBe(target);
  expect(takeGoogleDestination()).toBe("/");
});

it.each(["//example.org","https://example.org/s/abc/checkout","/s/../checkout","/s/abc/checkout?x=1",
  "/s/abc%2fdef/checkout","/s/a/checkout","/s/abc/account/orders/invalid","/s/abc/checkout#foo"])("rejects %s", value => {
  expect(authDestination(value)).toBe("/");
});

it.each(["/s/linen-house/account","/s/linen-house/account/orders/0123456789abcdef01234567/track",
  "/s/linen-house/account/addresses"])("keeps a store account destination through Google login %s",target=>{
  rememberGoogleDestination(target);
  expect(takeGoogleDestination()).toBe(target);
  expect(authPage("/signin",target)).toBe("/signin?returnTo="+target);
});
