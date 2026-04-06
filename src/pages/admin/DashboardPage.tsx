import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, Tags, ShoppingCart, Warehouse } from "lucide-react";
import { getAnalytics, type ApiAnalytics } from "@/services/api";
import { Skeleton } from "@/components/ui/skeleton";

const fallbackAnalytics: ApiAnalytics = {
  totalProducts: 24,
  totalCategories: 5,
  totalOrders: 156,
  totalStock: 842,
  productsPerCategory: [
    { category: "Men", count: 8 },
    { category: "Women", count: 10 },
    { category: "Kids", count: 4 },
    { category: "Accessories", count: 2 },
  ],
  stockDistribution: [],
};

export default function DashboardPage() {
  const [data, setData] = useState<ApiAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnalytics()
      .then(setData)
      .catch(() => setData(fallbackAnalytics))
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: "Total Products", value: data?.totalProducts ?? 0, icon: Package, color: "text-primary" },
    { label: "Categories", value: data?.totalCategories ?? 0, icon: Tags, color: "text-accent-foreground" },
    { label: "Total Orders", value: data?.totalOrders ?? 0, icon: ShoppingCart, color: "text-destructive" },
    { label: "Total Stock", value: data?.totalStock ?? 0, icon: Warehouse, color: "text-muted-foreground" },
  ];

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h2 className="text-2xl font-heading font-bold">Overview</h2>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="transition-shadow hover:shadow-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-body font-medium text-muted-foreground">
                {s.label}
              </CardTitle>
              <s.icon className={`h-5 w-5 ${s.color}`} />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-heading font-bold">{s.value.toLocaleString()}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
