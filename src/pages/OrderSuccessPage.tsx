import { Link } from "react-router-dom";
import { CheckCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const OrderSuccessPage = () => {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 flex items-center justify-center bg-background">
        <div className="text-center max-w-md mx-auto px-6 py-20">
          <div className="flex justify-center mb-6">
            <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center animate-in zoom-in duration-500">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
          </div>

          <h1 className="font-heading text-3xl font-semibold text-foreground mb-3 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-200">
            Order Placed!
          </h1>

          <p className="font-body text-muted-foreground mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-300">
            Your payment was successful and your order has been placed. You will
            receive a confirmation shortly.
          </p>

          <Link
            to="/"
            className="btn-outline-dark inline-block animate-in fade-in slide-in-from-bottom-4 duration-500 delay-500"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default OrderSuccessPage;
