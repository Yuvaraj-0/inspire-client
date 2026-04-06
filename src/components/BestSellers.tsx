import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useCart } from "@/context/CartContext";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { getProducts, type ApiProduct } from "@/services/api";

const BestSellers = () => {
  const { addToCart } = useCart();
  const { ref: headRef, isVisible: headVisible } = useScrollAnimation();
  const { ref: gridRef, isVisible: gridVisible } = useScrollAnimation(0.1);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProducts()
      .then((p) => setProducts(p))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section id="best-sellers" className="section-padding bg-card">
      <div className="max-w-7xl mx-auto">
        <h2
          ref={headRef}
          className={`font-heading text-3xl md:text-4xl font-semibold text-foreground text-center mb-12 transition-all duration-1000 ${
            headVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          Best Sellers
        </h2>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-6 md:gap-8">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="bg-secondary aspect-square rounded" />
                <div className="mt-4 h-4 bg-secondary rounded w-3/4" />
                <div className="mt-2 h-3 bg-secondary rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">
            No products available yet.
          </p>
        ) : (
          <div
            ref={gridRef}
            className="grid grid-cols-2 md:grid-cols-3 gap-6 md:gap-8"
          >
            {products.map((product, i) => (
              <div
                key={product.id}
                className={`group cursor-pointer transition-all duration-700 ${
                  gridVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
                }`}
                style={{ transitionDelay: gridVisible ? `${i * 100}ms` : "0ms" }}
              >
                <div className="overflow-hidden bg-secondary aspect-square relative">
                  {(product.variants?.[0]?.images?.[0] ?? product.images?.[0]) ? (
                    <img
                      src={product.variants?.[0]?.images?.[0] ?? product.images?.[0]}
                      alt={product.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                      width={600}
                      height={600}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
                      No Image
                    </div>
                  )}
                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-foreground/40 flex items-center justify-center gap-4 opacity-0 group-hover:opacity-100 transition-all duration-300">
                    <Link
                      to={`/product/${product.id}`}
                      className="px-5 py-2.5 bg-background/90 text-foreground text-xs font-body font-medium uppercase tracking-widest hover:bg-background transition-colors"
                    >
                      View
                    </Link>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(
                          {
                            product: {
                              id: product.id,
                              name: product.name,
                              basePrice: product.basePrice || 0,
                              image: product.variants?.[0]?.images?.[0] ?? product.images?.[0] ?? "",
                              category: product.category || "",
                              description: product.description || "",
                            },
                            color: product.variants?.[0]?.color || "",
                            size: product.variants?.[0]?.sizes?.[0]?.size || "M",
                            price: product.basePrice || 0,
                          },
                          1
                        );
                      }}
                      className="px-5 py-2.5 bg-background/90 text-foreground text-xs font-body font-medium uppercase tracking-widest hover:bg-background transition-colors"
                    >
                       Add to Cart
                    </button>
                  </div>
                  <div className="absolute inset-0 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                </div>
                <div className="mt-4">
                  <h3 className="font-body text-sm font-medium text-foreground">
                    {product.name}
                  </h3>
                  <p className="font-body text-sm text-muted-foreground mt-1">
                    ₹{(product.basePrice || 0).toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="text-center mt-12">
          <Link to="/shop" className="btn-outline-dark inline-block">
            Shop All
          </Link>
        </div>
      </div>
    </section>
  );
};

export default BestSellers;
