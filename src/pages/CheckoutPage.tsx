import { loadCheckout } from "@/lib/checkoutSdk";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { createCheckoutOrder, verifyPayment, type CartItemApi } from "@/services/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

declare global {
  interface Window {
    Razorpay: new (options: Record<string,unknown>)=>{open:()=>void;close:()=>void;on:(name:string,callback:(response:{error:{description:string}})=>void)=>void};
  }
}

const CheckoutPage = () => {
  const { items, totalPrice, clearCart } = useCart();
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    address: "",
    city: "",
    pincode: "",
    landmark: "",
    phone1: "",
    phone2: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const handleCheckout = async () => {
    if (!user || !token) {
      setError("Please log in to place an order.");
      return;
    }

    if (!form.name || !form.address || !form.city || !form.pincode || !form.phone1) {
      setError("Please fill all required fields.");
      return;
    }

    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const cartItems: CartItemApi[] = items.map((i) => ({
        productId: i.product.id,
        name: i.product.name,
        price: i.price,
        quantity: i.quantity,
        image: i.product.image,
        size: i.size,
        color: i.color,
      }));

      await loadCheckout();
      // Step 1: Create Razorpay order
      const orderData = await createCheckoutOrder({
        items: cartItems,
        totalAmount: totalPrice,
        addressDetails: form,
      });

      // Step 2: Open Razorpay checkout
      const options = {
        key: orderData.amount > 0 ? undefined : undefined, // key is set from backend
        amount: orderData.amount,
        currency: orderData.currency,
        name: "NextLevell",
        description: "Order Payment",
        order_id: orderData.id,
        handler: async function (response: {razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string}) {
          try {
            // Step 3: Verify payment
            await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              items: cartItems,
              totalAmount: totalPrice,
              addressDetails: form,
            });

            // Step 4: Clear cart and redirect
            clearCart();
            navigate("/order-success");
          } catch {
            setError("Payment verification failed. Please contact support.");
            setLoading(false);
          }
        },
        prefill: {
          name: form.name,
          contact: form.phone1,
        },
        theme: {
          color: "#6366f1",
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
          },
        },
      };

      // Fetch Razorpay key from environment or use a fallback
      // The key_id needs to be set on the frontend
      const API_BASE = import.meta.env.VITE_BASE_URL || "http://localhost:3001";
      const razorpayKeyRes = await fetch(`${API_BASE}/checkout/key`);
      if (razorpayKeyRes.ok) {
        const { key } = await razorpayKeyRes.json();
        options.key = key;
      }

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", function (response) {
        setError(`Payment failed: ${response.error.description}`);
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 bg-background">
        <div className="max-w-6xl mx-auto px-6 py-12">
          <h1 className="font-heading text-3xl md:text-4xl font-semibold text-foreground mb-10">
            Checkout
          </h1>

          {items.length === 0 ? (
            <div className="text-center py-20">
              <p className="font-body text-muted-foreground mb-4">Your cart is empty.</p>
              <button
                onClick={() => navigate("/")}
                className="btn-outline-dark inline-block"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
              {/* LEFT - FORM */}
              <div className="lg:col-span-3 space-y-6">
                <h2 className="font-heading text-xl font-semibold text-foreground">
                  Shipping Details
                </h2>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                      Full Name <span className="text-destructive">*</span>
                    </label>
                    <input
                      name="name"
                      value={form.name}
                      placeholder="Enter full name"
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                      Address <span className="text-destructive">*</span>
                    </label>
                    <input
                      name="address"
                      value={form.address}
                      placeholder="Street address"
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                        City <span className="text-destructive">*</span>
                      </label>
                      <input
                        name="city"
                        value={form.city}
                        placeholder="City"
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                        Pincode <span className="text-destructive">*</span>
                      </label>
                      <input
                        name="pincode"
                        value={form.pincode}
                        placeholder="Pincode"
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                      Landmark
                    </label>
                    <input
                      name="landmark"
                      value={form.landmark}
                      placeholder="Nearby landmark (optional)"
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                        Phone <span className="text-destructive">*</span>
                      </label>
                      <input
                        name="phone1"
                        value={form.phone1}
                        placeholder="Phone number"
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-body uppercase tracking-widest text-muted-foreground mb-1.5">
                        Alt. Phone
                      </label>
                      <input
                        name="phone2"
                        value={form.phone2}
                        placeholder="Alternate phone"
                        onChange={handleChange}
                        className="w-full px-4 py-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT - ORDER SUMMARY */}
              <div className="lg:col-span-2">
                <div className="bg-secondary border border-border rounded-xl p-6 sticky top-6">
                  <h2 className="font-heading text-lg font-semibold text-foreground mb-4">
                    Order Summary
                  </h2>

                  <div className="space-y-4 max-h-80 overflow-y-auto">
                    {items.map((item) => (
                      <div
                        key={`${item.product.id}-${item.color}-${item.size}`}
                        className="flex items-center gap-3"
                      >
                        <img
                          src={item.product.image}
                          alt={item.product.name}
                          className="w-14 h-14 object-cover rounded-md bg-muted"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-body text-sm text-foreground truncate">
                            {item.product.name}
                          </p>
                          <p className="font-body text-xs text-muted-foreground">
                            Size: {item.size} × {item.quantity}
                          </p>
                        </div>
                        <p className="font-body text-sm font-medium text-foreground">
                          ₹{(item.price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-border mt-4 pt-4">
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-body text-sm text-muted-foreground">
                        Subtotal
                      </span>
                      <span className="font-body text-sm text-foreground">
                        ₹{totalPrice.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-body text-sm text-muted-foreground">
                        Shipping
                      </span>
                      <span className="font-body text-sm text-foreground">
                        Free
                      </span>
                    </div>
                    <div className="border-t border-border mt-3 pt-3 flex justify-between items-center">
                      <span className="font-heading text-lg font-semibold text-foreground">
                        Total
                      </span>
                      <span className="font-heading text-lg font-semibold text-foreground">
                        ₹{totalPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {error && (
                    <p className="text-sm text-destructive mt-3">{error}</p>
                  )}

                  <button
                    onClick={handleCheckout}
                    disabled={loading}
                    className={`w-full mt-6 py-3.5 rounded-lg font-body text-sm font-medium uppercase tracking-widest transition-all duration-200 ${
                      loading
                        ? "bg-muted text-muted-foreground cursor-not-allowed"
                        : "bg-foreground text-background hover:opacity-90"
                    }`}
                  >
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                            fill="none"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                        Processing...
                      </span>
                    ) : (
                      "Place Order"
                    )}
                  </button>

                  {!user && (
                    <p className="text-xs text-muted-foreground text-center mt-3">
                      Please{" "}
                      <a href="/signin" className="underline text-foreground">
                        sign in
                      </a>{" "}
                      to place an order.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default CheckoutPage;