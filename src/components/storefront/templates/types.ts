import { createContext, useContext, type ReactNode, type ComponentType } from "react";
import type { ApiProduct, PublicWebsite } from "@/services/api";
import type { HomeProps } from "./registry";

export type Chrome = HomeProps & {
  root: string;
  brand: ReactNode;
  mark: ReactNode;
  menu: ReactNode;
  nav: ReactNode;
  tools: ReactNode;
  legal: ReactNode;
  directory: ReactNode;
  contact: ReactNode;
};
export type CardProps = {
  product: ApiProduct;
  index: number;
  href: string;
  photo: ReactNode;
  title: ReactNode;
  price: ReactNode;
  rating: ReactNode;
  wish: ReactNode;
  quick: (text: string, color?: string) => ReactNode;
};
export type ListingProps = {
  heading: ReactNode;
  query: ReactNode;
  sort: ReactNode;
  select: ReactNode;
  tabs: ReactNode;
  results: ReactNode;
  shop: HomeProps;
};
export type DetailProps = {
  labels?: PublicWebsite["labels"];
  product: ApiProduct;
  gallery: ReactNode;
  name: ReactNode;
  price: ReactNode;
  wish: ReactNode;
  description: ReactNode;
  options: ReactNode;
  buy: ReactNode;
  specs: ReactNode;
};
export type GalleryProps = {
  photo: ReactNode;
  controls: ReactNode;
  thumbs: ReactNode;
  extra: ReactNode;
  count: number;
  position: number;
};
export type CartProps = {
  labels?: PublicWebsite["labels"];
  heading: ReactNode;
  items: ReactNode;
  lines: {
    key: string;
    photo: ReactNode;
    info: ReactNode;
    controls: ReactNode;
    total: string;
    quantity: number;
  }[];
  summary: ReactNode;
  actions: ReactNode;
  compact: boolean;
  count: number;
};
export type Layout = {
  default: ComponentType<HomeProps>;
  Header: ComponentType<Chrome>;
  Mobile: ComponentType<Chrome>;
  Footer: ComponentType<Chrome>;
  Card: ComponentType<CardProps>;
  Listing: ComponentType<ListingProps>;
  Detail: ComponentType<DetailProps>;
  Gallery: ComponentType<GalleryProps>;
  Bag: ComponentType<CartProps>;
};
export type Quick = { product: ApiProduct; color?: string };
export const DesignContext = createContext<{
  layout?: Layout;
  id?: string;
  preview: boolean;
  labels?: PublicWebsite["labels"];
  quick?: (q: Quick) => void;
}>({
  preview: true,
});
export const useDesign = () => useContext(DesignContext);
