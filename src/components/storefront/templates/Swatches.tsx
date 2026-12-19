import type { CardProps } from "./types";

export function Swatches({ product, quick }: CardProps) {
  const available = product.variants.filter((v) => v.sizes.some((s) => s.stock > 0));
  if (!available.length) return quick(product.variants.length ? "View options" : "Quick view");
  return (
    <div className="studio-swatches">
      {available.slice(0, 4).map((v) => (
        <span key={v.color} style={{ backgroundColor: v.colorHex }} title={v.color}>
          {quick(v.color, v.color)}
        </span>
      ))}
    </div>
  );
}
