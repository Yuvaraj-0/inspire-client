import { useParams, Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCart } from "@/context/CartContext";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { getProductById, getProducts, type ApiProduct, type ColorVariant, type SizeVariant } from "@/services/api";

const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<ApiProduct | null>(null);
  const [allProducts, setAllProducts] = useState<ApiProduct[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedColor, setSelectedColor] = useState<ColorVariant | null>(null);
  const [selectedSize, setSelectedSize] = useState<SizeVariant | null>(null);
  
  const [added, setAdded] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();
  const { ref: imgRef, isVisible: imgVisible } = useScrollAnimation(0.1);
  const { ref: infoRef, isVisible: infoVisible } = useScrollAnimation(0.1);
  const [mainImageIdx, setMainImageIdx] = useState(0);
  
  useEffect(() => {
    if (!id) return;
    setLoading(true);

    Promise.all([
      getProductById(id),
      getProducts().catch(() => []) // for related products
    ])
      .then(([foundProduct, products]) => {
        setProduct(foundProduct);
        setAllProducts(products);
        if (foundProduct && foundProduct.variants?.length > 0) {
          setSelectedColor(foundProduct.variants[0]);
          setSelectedSize(null);
          setMainImageIdx(0);
        }
      })
      .catch(() => {
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="section-padding flex-1">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
            <div className="animate-pulse bg-secondary aspect-square rounded" />
            <div className="animate-pulse space-y-4 py-8">
              <div className="h-4 bg-secondary rounded w-1/4" />
              <div className="h-8 bg-secondary rounded w-3/4" />
              <div className="h-6 bg-secondary rounded w-1/4" />
              <div className="h-20 bg-secondary rounded w-full" />
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center py-32">
          <p className="text-muted-foreground">Product not found.</p>
        </div>
        <Footer />
      </div>
    );
  }

  const related = allProducts.filter(
    (p) => p.category === product.category && p.id !== product.id
  ).slice(0, 3); // Max 3 for showcase

  const galleryImages = (selectedColor?.images?.length ? selectedColor.images : product.images) || [];
  
  const currentStock = selectedSize ? selectedSize.stock : 0;
  
  // Change color logic
  const handleColorSelect = (colorVar: ColorVariant) => {
    setSelectedColor(colorVar);
    setSelectedSize(null);
    setQuantity(1);
    setMainImageIdx(0);
  };

  const handleSizeSelect = (sizeItem: SizeVariant) => {
    if (sizeItem.stock > 0) {
      setSelectedSize(sizeItem);
      setQuantity(1); 
    }
  };

  const handleAddToCart = () => {
    if (!selectedColor || !selectedSize || currentStock === 0) return;
    
    addToCart({
      product: {
        id: product.id,
        name: product.name,
        basePrice: product.basePrice,
        image: galleryImages[0] || "",
        category: product.category,
        description: product.description
      },
      color: selectedColor.color,
      size: selectedSize.size,
      price: selectedSize?.price ?? product?.basePrice ?? 0,
    }, quantity);
    
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="section-padding flex-1">
        <div className="max-w-7xl mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-body text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Shop
          </Link>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-20">
            {/* Gallery */}
            <div
              ref={imgRef}
              className={`flex flex-col gap-4 transition-all duration-1000 ${
                imgVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
              }`}
            >
              <div className="overflow-hidden bg-secondary aspect-square rounded relative">
                {galleryImages.length > 0 ? (
                  <img
                    src={galleryImages[mainImageIdx]}
                    alt={product.name}
                    className="w-full h-full object-cover transition-opacity duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                    No Image
                  </div>
                )}
              </div>
              
              {galleryImages.length > 1 && (
                <div className="flex gap-4 overflow-x-auto pb-2">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setMainImageIdx(idx)}
                      className={`shrink-0 w-20 h-20 bg-secondary rounded border-2 transition-all ${
                        mainImageIdx === idx ? "border-foreground opacity-100" : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img src={img} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info */}
            <div
              ref={infoRef}
              className={`flex flex-col pt-4 md:pt-10 transition-all duration-1000 delay-200 ${
                infoVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
              }`}
            >
              <p className="text-xs font-body tracking-widest uppercase text-muted-foreground mb-2">
                {product.category}
              </p>
              <h1 className="font-heading text-3xl md:text-4xl font-semibold text-foreground mb-3">
                {product.name}
              </h1>
              <p className="font-heading text-2xl text-foreground mb-6">
                ₹{(selectedSize?.price ?? product?.basePrice ?? 0).toFixed(2)}
              </p>
              <p className="font-body text-muted-foreground leading-relaxed mb-8">
                {product.description}
              </p>

              {/* Color */}
              {product.variants && product.variants.length > 0 && (
                <div className="mb-6">
                  <p className="text-xs font-body tracking-widest uppercase text-muted-foreground mb-3 flex justify-between">
                    <span>Color</span>
                    <span className="font-medium text-foreground">{selectedColor?.color}</span>
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {product.variants.map((v, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleColorSelect(v)}
                        className={`group w-9 h-9 rounded-full relative ${
                          selectedColor?.color === v.color
                            ? "ring-2 ring-offset-2 ring-foreground"
                            : "ring-1 ring-border hover:ring-foreground"
                        }`}
                        title={v.color}
                      >
                         <span 
                           className="absolute inset-[2px] rounded-full border border-border" 
                           style={{ backgroundColor: v.colorHex || "#ccc" }} 
                         />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Size */}
              {selectedColor && selectedColor.sizes && selectedColor.sizes.length > 0 && (
                <div className="mb-8">
                  <div className="flex justify-between items-end mb-3">
                    <p className="text-xs font-body tracking-widest uppercase text-muted-foreground">Size</p>
                    {selectedSize && currentStock <= 5 && currentStock > 0 && (
                      <p className="text-xs text-destructive font-medium">Only {currentStock} left!</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {selectedColor.sizes.map((s, idx) => (
                      <button
                        key={idx}
                        disabled={s.stock === 0}
                        onClick={() => handleSizeSelect(s)}
                        className={`w-12 h-12 border text-sm flex items-center justify-center font-body font-medium transition-colors duration-200 rounded-sm relative ${
                          selectedSize?.size === s.size
                            ? "bg-foreground text-background border-foreground"
                            : s.stock === 0 
                            ? "border-border text-muted opacity-40 cursor-not-allowed line-through" 
                            : "border-border text-foreground hover:border-foreground"
                        }`}
                      >
                        {s.size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity */}
              <div className="mb-8">
                <p className="text-xs font-body tracking-widest uppercase text-muted-foreground mb-3">
                  Quantity
                </p>

                {selectedSize && currentStock === 0 ? (
                  <p className="text-destructive text-sm font-body font-medium">Out of Stock</p>
                ) : (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={!selectedSize}
                      className="w-10 h-10 border border-border text-foreground hover:border-foreground transition-colors text-lg flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed rounded-sm"
                    >
                      −
                    </button>
                    <span className="font-body text-sm w-6 text-center">{quantity}</span>
                    <button
                      onClick={() => setQuantity((q) => selectedSize ? Math.min(currentStock, q + 1) : 1)}
                      disabled={!selectedSize || quantity >= currentStock}
                      className="w-10 h-10 border border-border text-foreground hover:border-foreground transition-colors text-lg flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed rounded-sm"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={handleAddToCart}
                disabled={!selectedSize || !selectedColor || currentStock === 0}
                className={`btn-outline-dark uppercase tracking-wider text-sm font-semibold rounded-sm inline-flex items-center justify-center gap-2 w-full md:w-auto ${
                  !selectedSize || !selectedColor || currentStock === 0 ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                {!selectedSize 
                  ? "Select Size" 
                  : currentStock === 0 
                  ? "Sold Out" 
                  : added 
                  ? "Added!" 
                  : "Add to Cart"}
              </button>
            </div>
          </div>

          {/* Related */}
          {related.length > 0 && (
            <div className="mt-24">
              <div className="flex items-center gap-4 mb-10">
                <div className="h-[1px] bg-border flex-1"></div>
                <h2 className="font-heading text-2xl font-semibold text-foreground tracking-wide uppercase px-4">
                  You May Also Like
                </h2>
                <div className="h-[1px] bg-border flex-1"></div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {related.map((p) => {
                  const firstImg = p.images?.[0] || p.variants?.[0]?.images?.[0];
                  return (
                    <Link
                      to={`/product/${p.id}`}
                      key={p.id}
                      className="group cursor-pointer block"
                    >
                      <div className="overflow-hidden bg-secondary aspect-[3/4] relative rounded-sm">
                        {firstImg ? (
                          <img
                            src={firstImg}
                            alt={p.name}
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
                            No Image
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                      </div>
                      <div className="mt-4 text-center">
                        <h3 className="font-body text-sm font-medium text-foreground tracking-wide">
                          {p.name}
                        </h3>
                        <p className="font-body text-sm text-muted-foreground mt-1 tracking-wider">
                          ₹{p.basePrice?.toFixed(2) || "0.00"}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export default ProductDetail;
