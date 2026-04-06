import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { getCategories, createCategory, getProducts, type ApiCategory, type ApiProduct } from "@/services/api";

export default function CategoriesPage() {
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  const loadCategoriesAndProducts = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const [c, p] = await Promise.all([getCategories(), getProducts()]);
      setCategories(c);
      setProducts(p);
    } catch {
      setCategories([
        { id: "1", name: "men" },
        { id: "2", name: "shirt" },
        { id: "3", name: "pant" }
      ]);
      setProducts([]);
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  useEffect(() => { loadCategoriesAndProducts(true); }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await createCategory(newName.trim());
      toast({ title: `Category "${newName}" added successfully` });
      setNewName("");
      loadCategoriesAndProducts(false);
    } catch (err: unknown) {
      const e = err as Error;
      toast({ 
        title: "Failed to add category", 
        description: e.message || "Unknown error", 
        variant: "destructive" 
      });
    } finally {
      setAdding(false);
    }
  };

  const countProducts = (cat: string) =>
    products.filter((p) => 
      p.category.toLowerCase() === cat.toLowerCase()
    ).length;

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">

      <h2 className="text-2xl font-heading font-bold">Categories</h2>

      {/* Add category input — no animation so toast is visible */}
      <div className="flex gap-3 max-w-md">
        <Input
          placeholder="New category name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        />
        <Button
          onClick={handleAdd}
          disabled={adding}
          className="gap-2 shrink-0"
        >
          {adding ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
              Adding...
            </span>
          ) : (
            <>
              <Plus className="h-4 w-4" /> Add
            </>
          )}
        </Button>
      </div>

      {/* Categories grid */}
      {categories.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>No categories yet. Add one above!</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <Card key={c.id} className="transition-shadow hover:shadow-md">
              <CardHeader className="pb-2">
                <CardTitle className="capitalize text-lg">{c.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <Badge variant="secondary">
                  {countProducts(c.name)} products
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

    </div>
  );
}