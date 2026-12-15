import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getMyOrders, type ApiOrder } from "@/services/api";
import { Package, User, Clock, CheckCircle2, ChevronRight, XCircle, Truck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link, useNavigate } from "react-router-dom";

export default function ProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/signin");
      return;
    }
    
    getMyOrders()
      .then((data) => setOrders(data))
      .catch((err) => console.error("Error fetching orders:", err))
      .finally(() => setLoading(false));
  }, [user, navigate]);

  if (!user) return null; // Let the useEffect redirect

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending": return <Clock className="w-4 h-4" />;
      case "paid": return <CheckCircle2 className="w-4 h-4" />;
      case "processing": return <Package className="w-4 h-4" />;
      case "out_for_delivery":
      case "shipped": return <Truck className="w-4 h-4" />;
      case "delivered": return <CheckCircle2 className="w-4 h-4" />;
      case "cancelled": return <XCircle className="w-4 h-4" />;
      default: return null;
    }
  };

  const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case "pending": return "secondary";
      case "paid": return "default";
      case "processing": return "default";
      case "out_for_delivery":
      case "shipped": return "default";
      case "delivered": return "outline";
      case "cancelled": return "destructive";
      default: return "default";
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <div className="section-padding flex-1">
        <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          
          <div className="flex items-center gap-4 border-b border-border pb-6">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary">
              <User className="w-8 h-8" />
            </div>
            <div>
              <h1 className="font-heading text-2xl md:text-3xl font-semibold text-foreground">
                My Profile
              </h1>
              <p className="text-muted-foreground font-body text-sm mt-1">
                {user.email} {user.role === "admin" && "(Admin)"}
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="font-heading text-xl font-medium tracking-wide">Order History & Tracking</h2>
            
            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="h-40 bg-secondary/50" />
                  </Card>
                ))}
              </div>
            ) : orders.length === 0 ? (
              <Card className="bg-secondary/20 border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <Package className="w-12 h-12 text-muted-foreground mb-4 opacity-50" />
                  <p className="font-body text-muted-foreground">You haven't placed any orders yet.</p>
                  <Link to="/shop" className="mt-4 text-primary font-medium hover:underline">
                    Start Shopping
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {orders.map((order) => (
                  <Card key={order.id} className="overflow-hidden">
                    <CardHeader className="bg-secondary/30 border-b border-border py-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <CardTitle className="text-sm font-medium flex flex-wrap items-center gap-2">
                             Order ID: <span className="font-mono text-xs uppercase text-muted-foreground">{order.id.slice(-8)}</span>
                          </CardTitle>
                          <p className="text-xs text-muted-foreground mt-1">
                            Placed on {new Date(order.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-sm font-medium">
  <span>Total: ₹{(order.totalAmount ?? 0).toFixed(2)}</span>  {/* ✅ fixed */}
  <Badge variant={getStatusColor(order.status)} className="flex items-center gap-1.5 capitalize px-3 py-1">
    {getStatusIcon(order.status)}
    {order.status.replace(/_/g," ")}
  </Badge>
</div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      {/* Tracking / Status visualization (simple text map) */}
                      <div className="px-6 py-4 border-b border-border bg-muted/20">
                         <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">Tracking Status</h4>
                         <div className="flex items-center gap-2 text-sm text-foreground">
                            {getStatusIcon(order.status)}
                            <span>Your order is currently <strong className="capitalize">{order.status.replace(/_/g," ")}</strong>.</span>
                         </div>
                      </div>

                      {/* Items */}
                      <div className="p-6">
                        <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4">Items</h4>
                        <div className="space-y-4">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="flex items-start gap-4">
                              {item.image ? (
                                <img src={item.image} alt={item.name} className="w-20 h-20 object-cover rounded border" />
                              ) : (
                                <div className="w-20 h-20 bg-secondary rounded flex items-center justify-center text-xs text-muted-foreground border">No Img</div>
                              )}
                              <div className="flex-1">
                                <h5 className="font-medium text-sm">{item.name}</h5>
                                <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
  <p>Price: ₹{(item.price ?? 0).toFixed(2)}</p>  {/* ✅ fixed */}
  <p>Quantity: {item.quantity}</p>
  {item.color && item.color !== "Default" && <p>Color: {item.color}</p>}
  {item.size && <p>Size: {item.size}</p>}
</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
