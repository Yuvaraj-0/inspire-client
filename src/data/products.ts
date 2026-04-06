// Product type that works with both static data and DB products
export interface SizeVariant {
  size: string;
  stock: number;
  price: number;
}

export interface ColorVariant {
  color: string;
  colorHex: string;
  images: string[];
  sizes: SizeVariant[];
}

export interface Product {
  id: string;
  name: string;
  basePrice: number;
  priceLabel?: string;
  images: string[];
  variants: ColorVariant[];
  category: string;
  description: string;
}

// Default sizes for products that don't specify them
export const DEFAULT_SIZES = ["S", "M", "L", "XL"];
