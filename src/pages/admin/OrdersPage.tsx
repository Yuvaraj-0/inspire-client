import { useEffect, useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Package, MapPin } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import {
  getAdminOrders,
  updateOrderStatus,
  type ApiOrder,
} from "@/services/api";

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  paid: "default",
  processing: "default",
  shipped: "default",
  out_for_delivery: "default",
  delivered: "outline",
  cancelled: "destructive",
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [viewOrder, setViewOrder] = useState<ApiOrder | null>(null);
  
  const [page, setPage] = useState(1);
  const perPage = 10;

  const loadOrders = () => {
    setLoading(true);
    getAdminOrders()
      .then((data) => setOrders(data))
      .catch(() => toast({ title: "Failed to load orders", variant: "destructive" }))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadOrders(); }, []);

  const handleStatusChange = async (id: string, status: ApiOrder['status']) => {
    try {
      const updated = await updateOrderStatus(id, status);
      setOrders(orders.map(o => o.id === id ? updated : o));
      if (viewOrder && viewOrder.id === id) {
        setViewOrder(updated);
      }
      toast({ title: `Order status updated to ${status}` });
    } catch (err: unknown) {
      const error = err as Error;
      toast({ title: error.message || "Failed to update status", variant: "destructive" });
    }
  };

  const filtered = useMemo(() => {
    let list = orders;
    if (filterStatus !== "all") {
      list = list.filter((o) => o.status === filterStatus);
    }
    if (search) {
      const lowerSearch = search.toLowerCase();
      list = list.filter((o) => 
        o.id.toLowerCase().includes(lowerSearch) ||
        o.address?.name?.toLowerCase().includes(lowerSearch) ||
        (typeof o.userId === 'object' && o.userId?.email?.toLowerCase().includes(lowerSearch))
      );
    }
    return list;
  }, [orders, filterStatus, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * perPage;
    return filtered.slice(start, start + perPage);
  }, [filtered, page]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-2xl font-heading font-bold">Orders</h2>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by Order ID, Name, Default Email..." 
            value={search} 
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} 
            className="pl-9" 
          />
        </div>
        <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="paid">Paid</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="shipped">Shipped</SelectItem>
            <SelectItem value="out_for_delivery">Out for delivery</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Total amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((order) => {
                const customerName = order.address?.name || (typeof order.userId === 'object' ? order.userId.name : 'Unknown');
                return (
                  <TableRow key={order.id}>
                    <TableCell className="font-medium font-mono text-xs text-muted-foreground uppercase">{order.id.slice(-8)}</TableCell>
                    <TableCell>
                      <div>{customerName}</div>
                      {typeof order.userId === 'object' && order.userId.email && (
                        <div className="text-xs text-muted-foreground">{order.userId.email}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{new Date(order.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>₹{order.totalAmount?.toFixed(2) || "0.00"}</TableCell>
                    <TableCell>
                      <Select 
                        value={order.status} 
                        onValueChange={(val) => handleStatusChange(order.id, val as ApiOrder['status'])}
                      >
                        <SelectTrigger className={`h-8 w-32 text-xs capitalize`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="paid" disabled>Paid</SelectItem>
                          <SelectItem value="processing">Processing</SelectItem>
                          <SelectItem value="shipped">Shipped</SelectItem>
            <SelectItem value="out_for_delivery">Out for delivery</SelectItem>
                          <SelectItem value="delivered">Delivered</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => setViewOrder(order)}>View Details</Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {paginated.length === 0 && !loading && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No orders found</TableCell></TableRow>
              )}
              {loading && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading orders...</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="flex items-center text-sm text-muted-foreground">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}

      {/* View Order Details Dialog */}
      <Dialog open={!!viewOrder} onOpenChange={(open) => !open && setViewOrder(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] p-0 flex flex-col">
          <DialogHeader className="px-6 py-4 border-b">
            <DialogTitle className="flex items-center justify-between">
              <span>Order Details</span>
              {viewOrder && (
                <Badge variant={statusColors[viewOrder.status] || "default"} className="capitalize">
                  {viewOrder.status.replace(/_/g," ")}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              Order ID: <span className="font-mono">{viewOrder?.id}</span> 
              <br/> 
              Placed on: {viewOrder ? new Date(viewOrder.createdAt).toLocaleString() : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6">
            {viewOrder && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Customer Info */}
                  <Card>
                    <CardContent className="p-4 space-y-2">
                      <h3 className="font-semibold text-sm flex items-center gap-2"><MapPin className="w-4 h-4 text-muted-foreground"/> Shipping Address</h3>
                      <div className="text-sm text-muted-foreground space-y-1 pt-2">
                        <p className="font-medium text-foreground">{viewOrder.address?.name}</p>
                        <p>{viewOrder.address?.address}</p>
                        {viewOrder.address?.landmark && <p>Landmark: {viewOrder.address.landmark}</p>}
                        <p>{viewOrder.address?.city} - {viewOrder.address?.pincode}</p>
                        <p className="pt-2">Phone 1: {viewOrder.address?.phone1}</p>
                        {viewOrder.address?.phone2 && <p>Phone 2: {viewOrder.address.phone2}</p>}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Payment Details */}
                  <Card>
                    <CardContent className="p-4 space-y-2">
                      <h3 className="font-semibold text-sm">Payment Details</h3>
                      <div className="text-sm text-muted-foreground space-y-1 pt-2">
                        <p>Total Amount: <span className="font-medium text-foreground">₹{viewOrder.totalAmount?.toFixed(2)}</span></p>
                        <p>Razorpay ID: {viewOrder.razorpayOrderId || "N/A"}</p>
                        <p>Payment ID: {viewOrder.paymentId || "N/A"}</p>
                        <div className="pt-2 flex items-center gap-2">
                          Status: 
                          <Select 
                            value={viewOrder.status} 
                            onValueChange={(val) => handleStatusChange(viewOrder.id, val as ApiOrder['status'])}
                          >
                            <SelectTrigger className="h-8 w-36 text-xs capitalize"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="paid" disabled>Paid</SelectItem>
                              <SelectItem value="processing">Processing</SelectItem>
                              <SelectItem value="shipped">Shipped</SelectItem>
            <SelectItem value="out_for_delivery">Out for delivery</SelectItem>
                              <SelectItem value="delivered">Delivered</SelectItem>
                              <SelectItem value="cancelled">Cancelled</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Items */}
                <div>
                  <h3 className="font-semibold text-lg mb-3 flex items-center gap-2"><Package className="w-5 h-5"/> Items Purchased</h3>
                  <div className="space-y-3">
                    {viewOrder.items?.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-4 bg-secondary/30 p-3 rounded-lg border">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded" />
                        ) : (
                          <div className="w-16 h-16 bg-secondary rounded flex items-center justify-center text-xs text-muted-foreground">N/A</div>
                        )}
                        <div className="flex-1">
                          <p className="font-medium text-sm">{item.name}</p>
                          <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                            {item.color && item.color !== 'Default' && <span>Color: {item.color}</span>}
                            {item.size && <span>Size: {item.size}</span>}
                            <span>Qty: {item.quantity}</span>
                          </div>
                        </div>
                        <div className="font-medium text-sm">
                          ₹{(item.price * item.quantity).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
          
          <DialogFooter className="px-6 py-4 border-t bg-background">
            <Button variant="outline" onClick={() => setViewOrder(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
