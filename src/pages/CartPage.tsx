import { Link } from "react-router-dom";
import { Minus, Plus, Trash2, ArrowLeft, ShoppingBag } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useCart } from "@/context/CartContext";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { useState, useEffect } from "react";
import { getProducts, type ApiProduct } from "@/services/api";

const CartPage = () => {
  const [allProducts, setAllProducts] = useState<ApiProduct[]>([]);
  const { items, updateQuantity, removeFromCart, totalPrice } = useCart();
  const { ref, isVisible } = useScrollAnimation(0.05);

  useEffect(() => {
    if (!items.length) return;

    const cartProductIds = items.map((item) => item.product.id);

    getProducts()
      .then((products) => {
        const cartProducts = products.filter((p) =>
          cartProductIds.includes(p.id)
        );
        setAllProducts(cartProducts);
      })
      .catch(() => setAllProducts([]));
  }, [items]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="section-padding flex-1">
        <div
          ref={ref}
          className={`max-w-4xl mx-auto transition-all duration-1000 ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
          }`}
        >
          <h1 className="font-heading text-3xl md:text-4xl font-semibold text-foreground mb-10">
            Your Cart
          </h1>

          {items.length === 0 ? (
            <div className="text-center py-20">
              <ShoppingBag className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="font-body text-muted-foreground mb-6">
                Your cart is empty.
              </p>
              <Link to="/" className="btn-outline-dark inline-block">
                Continue Shopping
              </Link>
            </div>
          ) : (
            <>
              <div className="border-t border-border">
                {items.map((item) => {
                  const stockProduct = allProducts.find((p) => p.id === item.product.id);
                  const variant = stockProduct?.variants?.find(v => v.color === item.color);
                  const sizeObj = variant?.sizes?.find(s => s.size === item.size);
                  const stockForSize = sizeObj?.stock ?? 0;
                  const colorHex = variant?.colorHex || "#ccc";

                  return (
                    <div
                      key={`${item.product.id}-${item.color}-${item.size}`}
                      className="flex items-center gap-4 md:gap-6 py-6 border-b border-border"
                    >
                      <Link to={`/product/${item.product.id}`} className="shrink-0 flex items-center justify-center bg-secondary aspect-square w-20 h-20 md:w-24 md:h-24">
                        {item.product.image ? (
                           <img
                             src={item.product.image}
                             alt={item.product.name}
                             className="w-full h-full object-cover"
                           />
                        ) : (
                           <span className="text-xs text-muted-foreground">No img</span>
                        )}
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/product/${item.product.id}`}
                          className="font-body text-sm font-medium text-foreground hover:underline line-clamp-1 block"
                        >
                          {item.product.name}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                           <p className="font-body text-xs text-muted-foreground flex items-center gap-1">
                             <span className="w-3 h-3 rounded-full inline-block border border-border" style={{ backgroundColor: colorHex }}></span>
                             {item.color} | Size: {item.size}
                           </p>
                        </div>
                        <p className="font-body text-sm text-foreground mt-1">
                          ₹{(item.price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuantity(item.product.id, item.color, item.size, -1)}
                          className="w-8 h-8 border border-border flex items-center justify-center hover:bg-secondary transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-body text-sm">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.product.id, item.color, item.size, 1)}
                          disabled={item.quantity >= stockForSize}
                          className="w-8 h-8 border border-border flex items-center justify-center hover:bg-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product.id, item.color, item.size)}
                        className="text-muted-foreground hover:text-destructive transition-colors ml-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 flex flex-col items-end">
                <div className="flex items-baseline gap-4 mb-6">
                  <span className="font-body text-sm text-muted-foreground uppercase tracking-widest">
                    Total
                  </span>
                  <span className="font-heading text-2xl text-foreground">
                    ₹{totalPrice.toFixed(2)}
                  </span>
                </div>
                <Link to="/checkout" className="btn-outline-dark w-full md:w-auto text-center">
                  Checkout
                </Link>
                <Link
                  to="/"
                  className="inline-flex items-center justify-center gap-2 mt-4 text-sm font-body text-muted-foreground hover:text-foreground transition-colors w-full md:w-auto"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Continue Shopping
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default CartPage;
