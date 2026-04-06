import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { getProducts, getCategories, type ApiProduct, type ApiCategory } from "@/services/api";

const ProductCard = ({ product, isVisible, index }: { product: ApiProduct, isVisible: boolean, index: number }) => {
  const [imgIdx, setImgIdx] = useState(0);
  const [isHovering, setIsHovering] = useState(false);

  // collect all images
  const allImages: string[] = [];
  if (product.images?.length) {
    allImages.push(...product.images);
  }
  if (product.variants?.length) {
    product.variants.forEach(v => {
      if (v.images?.length) {
        allImages.push(...v.images);
      }
    });
  }
  const uniqueImages = Array.from(new Set(allImages));
  
  useEffect(() => {
    if (!isHovering || uniqueImages.length <= 1) return;
    const interval = setInterval(() => {
      setImgIdx(prev => (prev + 1) % uniqueImages.length);
    }, 1200);
    return () => clearInterval(interval);
  }, [isHovering, uniqueImages.length]);

  const defaultImg = product.variants?.[0]?.images?.[0] ?? product.images?.[0] ?? "";
  const displayImg = isHovering && uniqueImages.length > 0 ? uniqueImages[imgIdx] : defaultImg;
  const price = product.basePrice || 0;
  const defaultColor = product.variants?.[0]?.color;

  return (
    <div
      className={`group cursor-pointer transition-all duration-700 block ${
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      }`}
      style={{ transitionDelay: isVisible ? `${Math.min(index, 8) * 80}ms` : "0ms" }}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => {
        setIsHovering(false);
        setImgIdx(0);
      }}
    >
      <Link to={`/product/${product.id}`} className="block overflow-hidden bg-secondary aspect-[3/4] relative rounded-sm">
        {displayImg ? (
          <img
            src={displayImg}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
            No Image
          </div>
        )}
        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-end p-4">
           <div
             className="w-full text-center px-4 py-3 bg-background/95 text-foreground text-xs font-body font-bold uppercase tracking-widest hover:bg-background transition-colors translate-y-4 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"
           >
             Quick View
           </div>
        </div>
      </Link>
      <div className="mt-4 text-center pb-2">
        <h3 className="font-body text-sm font-medium text-foreground tracking-wide">
          <Link to={`/product/${product.id}`} className="hover:underline">{product.name}</Link>
        </h3>
        <p className="font-body text-sm text-muted-foreground mt-1 tracking-wider">
          ₹{price.toFixed(2)}
        </p>
        {defaultColor && (
          <p className="font-body text-[10px] uppercase text-muted-foreground mt-1">
            {defaultColor} {product.variants && product.variants.length > 1 ? `+${product.variants.length - 1} more` : ''}
          </p>
        )}
      </div>
    </div>
  );
};

const ShopPage = () => {
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { ref: headRef, isVisible: headVisible } = useScrollAnimation();
  const { ref: gridRef, isVisible: gridVisible } = useScrollAnimation(0.05);

  useEffect(() => {
    setLoading(true);
    setError(null);

    Promise.all([
      getProducts().catch((err) => {
        console.error("❌ getProducts failed:", err);
        return [];
      }),
      getCategories().catch((err) => {
        console.error("❌ getCategories failed:", err);
        return [];
      }),
    ])
      .then(([p, c]) => {
        setProducts(p as ApiProduct[]);
        setCategories(c as ApiCategory[]);
      })
      .catch((err) => {
        console.error("❌ Unexpected error:", err);
        setError("Failed to load products. Please ensure the server is running.");
        setProducts([]);
        setCategories([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = products.filter((p) => {
    if (!p) return false;
    const matchCat = filterCat === "all" || 
      (p.category && p.category.toLowerCase() === filterCat.toLowerCase());
    const matchSearch = !search || 
      (p.name && p.name.toLowerCase().includes(search.toLowerCase())) ||
      (p.description && p.description.toLowerCase().includes(search.toLowerCase()));
    return matchCat && matchSearch;
  });

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="section-padding">
        <div className="max-w-7xl mx-auto">
          <h1
            ref={headRef}
            className={`font-heading text-3xl md:text-4xl font-semibold text-foreground text-center mb-4 transition-all duration-1000 ${
              headVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
            }`}
          >
            Shop All
          </h1>
          <p className="font-body text-muted-foreground text-center mb-10">
            Browse our entire collection
          </p>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="w-full sm:w-64 px-4 py-2.5 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm font-body"
            />
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() => setFilterCat("all")}
                className={`px-4 py-2 rounded-full text-xs font-body font-medium uppercase tracking-widest transition-colors ${
                  filterCat === "all"
                    ? "bg-foreground text-background"
                    : "bg-secondary text-foreground hover:bg-muted"
                }`}
              >
                All
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setFilterCat(c.name)}
                  className={`px-4 py-2 rounded-full text-xs font-body font-medium uppercase tracking-widest transition-colors capitalize ${
                    filterCat === c.name
                      ? "bg-foreground text-background"
                      : "bg-secondary text-foreground hover:bg-muted"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="bg-secondary aspect-square rounded" />
                  <div className="mt-4 h-4 bg-secondary rounded w-3/4" />
                  <div className="mt-2 h-3 bg-secondary rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-20">
              <p className="font-body text-destructive mb-4">{error}</p>
              <button 
                onClick={() => window.location.reload()}
                className="px-6 py-2 bg-primary text-primary-foreground rounded-md text-sm font-body"
              >
                Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20">
              <p className="font-body text-muted-foreground">
                {search || filterCat !== "all"
                  ? "No products match your filters."
                  : "No products available yet."}
              </p>
            </div>
          ) : (
            <div
              ref={gridRef}
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 md:gap-8"
            >
              {filtered.map((product, i) => (
                <ProductCard key={product.id} product={product} isVisible={gridVisible} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ShopPage;
