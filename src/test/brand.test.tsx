import page from "../../index.html?raw";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import type { PublicWebsite } from "@/services/api";
import { StoreIdentity } from "@/premium/Identity";
import { StoreMetadata } from "@/pages/storefront/Information";

const original = document.head.innerHTML;
afterEach(() => { document.head.innerHTML = original; });

it("uses the store's own metadata and one tab icon, then restores the platform", () => {
  const root = new DOMParser().parseFromString(page, "text/html");
  document.head.innerHTML = root.head.innerHTML;
  const meta = (key: string) => document.querySelector<HTMLMetaElement>(
    `meta[name="${key}"],meta[property="${key}"]`,
  )?.content;
  const icon = () => document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.getAttribute("href");
  expect(document.title).toBe("TechVStore");
  expect(document.head.innerHTML).not.toMatch(/inspire|lovable/i);
  expect(meta("og:title")).toBe("TechVStore");
  expect(icon()).toBe("/techvstore.svg");

  const store = { name: "Blue Sky", logo: "https://example.com/logo.png", slug: "blue-sky" };
  const website = { seo: { title: "Blue Sky Clothing" } } as PublicWebsite;
  const view = render(
    <MemoryRouter initialEntries={["/s/blue-sky"]}>
      <StoreIdentity favicon={store.logo} />
      <StoreMetadata shop={{ store, products: [], website }} />
    </MemoryRouter>,
  );
  expect(document.title).toBe("Blue Sky Clothing");
  expect(meta("og:site_name")).toBe(store.name);
  expect(meta("twitter:title")).toBe(document.title);
  expect(meta("og:image")).toBe(store.logo);
  expect(document.querySelectorAll('link[rel="icon"]')).toHaveLength(1);
  expect(icon()).toBe(store.logo);
  view.unmount();
  expect(document.title).toBe("TechVStore");
  expect(meta("og:site_name")).toBe("TechVStore");
  expect(meta("twitter:title")).toBe("TechVStore");
  expect(icon()).toMatch(/\/techvstore\.svg$/);
});
