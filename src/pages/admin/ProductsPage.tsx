import { useEffect, useState, useMemo, useRef } from "react";
import PhotoPreview from "@/components/seller/PhotoPreview";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Search, Upload, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getCategories,
  type ApiProduct,
  type ApiCategory,
  type ColorVariant,
  type SizeVariant
} from "@/services/api";

const emptyForm = { name: "", basePrice: 0, category: "", description: "" };

export default function ProductsPage() {
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [form, setForm] = useState(emptyForm);
  const [variants, setVariants] = useState<ColorVariant[]>([]);
  const [generalSizes, setGeneralSizes] = useState<SizeVariant[]>([]);

  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [variantImageFiles, setVariantImageFiles] = useState<Record<number, File[]>>({});

  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 10;
  const generalFilesRef = useRef<HTMLInputElement>(null);
  const variantFilesRef = useRef<HTMLInputElement>(null);
  const [activeVariantUploadIdx, setActiveVariantUploadIdx] = useState<number | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([getProducts(), getCategories()])
      .then(([p, c]) => {
        setProducts(p);
        setCategories(c);
      })
      .catch(() => {
        setProducts([]);
        setCategories([]);
        toast({ title: "Failed to load products", variant: "destructive" });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    let list = products;
    if (filterCat !== "all") list = list.filter((p) => p.category === filterCat);
    if (search) list = list.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [products, filterCat, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * perPage;
    return filtered.slice(start, start + perPage);
  }, [filtered, page]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setVariants([]);
    setGeneralSizes([]);
    setImageFiles([]);
    setExistingImages([]);
    setVariantImageFiles({});
    setDialogOpen(true);
  };

  const openEdit = (p: ApiProduct) => {
    setEditId(p.id);
    setForm({ name: p.name, basePrice: p.basePrice || 0, category: p.category, description: p.description });
    
    const vars = structuredClone(p.variants || []);
    if (vars.length === 1 && vars[0].color === "Default" && (!vars[0].images || vars[0].images.length === 0)) {
       setGeneralSizes(vars[0].sizes || []);
       setVariants([]);
    } else {
       setVariants(vars);
       setGeneralSizes([]);
    }
    
    setExistingImages(p.images || []);
    setImageFiles([]);
    setVariantImageFiles({});
    setDialogOpen(true);
  };

  const handleGeneralImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length > 0) {
      setImageFiles(prev => [...prev, ...Array.from(files)]);
    }
  };

  const removeGeneralImageFile = (index: number) => {
    setImageFiles(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingGeneralImage = (index: number) => {
    setExistingImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleVariantImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0 && activeVariantUploadIdx !== null) {
      const idx = activeVariantUploadIdx;
      setVariantImageFiles(prev => {
        const current = prev[idx] || [];
        return { ...prev, [idx]: [...current, ...Array.from(files)] };
      });
    }
    setActiveVariantUploadIdx(null);
    if (variantFilesRef.current) variantFilesRef.current.value = "";
  };

  const removeVariantImageFile = (vIdx: number, fileIdx: number) => {
    setVariantImageFiles(prev => {
      const current = prev[vIdx] || [];
      return { ...prev, [vIdx]: current.filter((_, i) => i !== fileIdx) };
    });
  };

  const removeExistingVariantImage = (vIdx: number, imgIdx: number) => {
    const next = [...variants];
    if (next[vIdx].images) {
      next[vIdx].images.splice(imgIdx, 1);
      setVariants(next);
    }
  };

  const addVariant = () => {
    setVariants([...variants, { color: "", colorHex: "#000000", images: [], sizes: [] }]);
  };

  const updateVariant = <K extends keyof ColorVariant>(idx: number, field: K, value: ColorVariant[K]) => {
    const next = [...variants];
    next[idx][field] = value;
    setVariants(next);
  };

  const removeVariant = (idx: number) => {
    const next = [...variants];
    next.splice(idx, 1);
    setVariants(next);
    
    // Keep each pending file attached to its color when earlier rows disappear.
    setVariantImageFiles(prev => Object.fromEntries(Object.entries(prev)
      .filter(([key]) => Number(key) !== idx)
      .map(([key, files]) => [Number(key) > idx ? Number(key)-1 : Number(key), files])));
  };

  const addSize = (vIdx: number) => {
    const next = [...variants];
    next[vIdx].sizes.push({ size: "", stock: 0, price: 0 });
    setVariants(next);
  };

  const updateSize = <K extends keyof SizeVariant>(vIdx: number, sIdx: number, field: K, value: SizeVariant[K]) => {
    const next = [...variants];
    next[vIdx].sizes[sIdx][field] = value;
    setVariants(next);
  };

  const removeSize = (vIdx: number, sIdx: number) => {
    const next = [...variants];
    next[vIdx].sizes.splice(sIdx, 1);
    setVariants(next);
  };

  const addGeneralSize = () => {
    setGeneralSizes([...generalSizes, { size: "", stock: 0, price: 0 }]);
  };

  const updateGeneralSize = <K extends keyof SizeVariant>(sIdx: number, field: K, value: SizeVariant[K]) => {
    const next = [...generalSizes];
    next[sIdx][field] = value;
    setGeneralSizes(next);
  };

  const removeGeneralSize = (sIdx: number) => {
    const next = [...generalSizes];
    next.splice(sIdx, 1);
    setGeneralSizes(next);
  };

  const getTotalStock = (p: ApiProduct) => {
    if (!p.variants) return 0;
    return p.variants.reduce((acc, v) => acc + (v.sizes?.reduce((sum, s) => sum + s.stock, 0) || 0), 0);
  };

  const handleSave = async () => {
    if (saving) return;
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    if (!form.category) { toast({ title: "Category is required", variant: "destructive" }); return; }

    const rows = variants.map((v, index) => ({
      files: variantImageFiles[index] || [],
      variant: {
      ...v,
      color: v.color.trim() || "Default", // Auto-default nameless general sizes correctly
      sizes: v.sizes.filter(s => s.size && s.size.trim() !== "")
      }
    })).filter(({variant, files}) => variant.sizes.length > 0 || variant.images.length > 0 || files.length > 0);
    const cleanedVariants = rows.map(row=>row.variant);

    let finalVariants = cleanedVariants;

    if (finalVariants.length === 0 && generalSizes.length > 0) {
       const cleanedGeneral = generalSizes.filter(s => s.size && s.size.trim() !== "");
       if (cleanedGeneral.length > 0) {
         finalVariants = [{
            color: "Default",
            colorHex: "#000000",
            images: [],
            sizes: cleanedGeneral
         }];
       }
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("name", form.name);
      fd.append("basePrice", String(form.basePrice));
      fd.append("category", form.category);
      fd.append("description", form.description);

      // Append new general images
      imageFiles.forEach(f => fd.append("images", f));
      
      // Append existing general images strings
      if (editId && !existingImages.length) fd.append("existingImages","[]");
      existingImages.forEach(img => fd.append("existingImages", img));

      // Append files for variants mapped by index
      rows.forEach(({files}, idx) => {
        files.forEach(f => {
          fd.append(`variantImages_${idx}`, f);
        });
      });

      fd.append("variants", JSON.stringify(finalVariants));

      if (editId) {
        await updateProduct(editId, fd);
        toast({ title: "Product updated" });
      } else {
        await createProduct(fd);
        toast({ title: "Product created" });
      }
      load();
      setDialogOpen(false);
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Failed to save product", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteProduct(id);
      toast({ title: "Product deleted" });
    } catch {
      toast({ title: "Failed to delete product", variant: "destructive" });
    }
    load();
  };

  const set = (key: string, value: string | number) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-2xl font-heading font-bold">Products</h2>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add Product
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="pl-9" />
        </div>
        <Select value={filterCat} onValueChange={(v) => { setFilterCat(v); setPage(1); }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Image</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Base Price</TableHead>
                <TableHead className="text-right">Total Stock</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((p) => {
                const stock = getTotalStock(p);
                const firstImg = p.images?.[0] || p.variants?.[0]?.images?.[0];
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      {firstImg ? <img src={firstImg} alt={p.name} className="w-10 h-10 object-cover rounded" /> : <div className="w-10 h-10 bg-muted rounded flex items-center justify-center text-xs text-muted-foreground">N/A</div>}
                    </TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell><Badge variant="secondary" className="capitalize">{p.category}</Badge></TableCell>
                    <TableCell className="text-right">₹{p.basePrice?.toFixed(2) || "0.00"}</TableCell>
                    <TableCell className="text-right">
                      <span className={stock < 10 ? "text-destructive font-semibold" : ""}>{stock}</span>
                      {stock < 10 && <span className="ml-1 text-xs text-destructive">Low</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {paginated.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No products found</TableCell></TableRow>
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

      {/* Builder Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0 overflow-hidden flex flex-col">
          <DialogHeader className="px-6 py-4 border-b">
            <DialogTitle>{editId ? "Edit Product" : "Add Product"}</DialogTitle>
            <DialogDescription>Define base traits and precise variants.</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6 min-h-0">
            <div className="grid gap-6">
              {/* Box: Details */}
              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">General Info</h3>
                <Input placeholder="Product name" value={form.name} onChange={(e) => set("name", e.target.value)} />
                <div className="grid grid-cols-2 gap-4">
                  <Input type="number" placeholder="Base Price" value={form.basePrice || ""} onChange={(e) => set("basePrice", +e.target.value)} />
                  <Select value={form.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                    </SelectContent>
                    </Select>
                </div>
                {/* General Sizes */}
                <div>
                  <div className="flex items-center justify-between mb-2 bg-muted/50 p-2 rounded">
                    <label className="text-xs font-semibold">General Sizes (if no colors)</label>
                    <Button type="button" variant="ghost" size="sm" onClick={addGeneralSize}><Plus className="w-3 h-3 mr-1"/> Add Size</Button>
                  </div>
                  <div className="space-y-2">
                    {generalSizes?.map((s, sIdx) => (
                      <div key={sIdx} className="flex gap-2 items-center bg-background p-2 rounded border">
                        <Select value={s.size} onValueChange={v => updateGeneralSize(sIdx, "size", v)}>
                          <SelectTrigger className="w-[100px] h-8"><SelectValue placeholder="Size" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="S">S</SelectItem>
                            <SelectItem value="M">M</SelectItem>
                            <SelectItem value="L">L</SelectItem>
                            <SelectItem value="XL">XL</SelectItem>
                            <SelectItem value="XXL">XXL</SelectItem>
                            <SelectItem value="XXXL">XXXL</SelectItem>
                            <SelectItem value="FREE">FREE</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input type="number" placeholder="Stock" value={s.stock} onChange={e => updateGeneralSize(sIdx, "stock", +e.target.value)} className="h-8"/>
                        <Input type="number" placeholder="Price (optional)" value={s.price || ""} onChange={e => updateGeneralSize(sIdx, "price", +e.target.value)} className="h-8"/>
                        <Button type="button" variant="ghost" size="icon" onClick={() => removeGeneralSize(sIdx)} className="h-8 w-8"><X className="w-4 h-4 text-destructive"/></Button>
                      </div>
                    ))}
                    {generalSizes?.length === 0 && <p className="text-xs text-muted-foreground p-2">No general sizes added.</p>}
                  </div>
                </div>

                <textarea className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" placeholder="Description" value={form.description} onChange={(e) => set("description", e.target.value)} />
              </div>

              {/* Box: General Images */}
              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">General Images</h3>
                <input ref={generalFilesRef} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleGeneralImageChange} className="hidden" />
                <Button type="button" variant="outline" onClick={() => generalFilesRef.current?.click()} className="gap-2"><Upload className="h-4 w-4" /> Add Images</Button>
                <div className="flex flex-wrap gap-2 mt-2">
                  {existingImages.map((img, i) => (
                    <div key={`exist-${i}`} className="relative bg-muted rounded border w-24 h-24 overflow-hidden">
                      <img src={img} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => removeExistingGeneralImage(i)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"><X className="w-3 h-3"/></button>
                    </div>
                  ))}
                  {imageFiles.map((file, i) => (
                    <div key={`new-${i}`} className="relative bg-muted rounded border w-24 h-24 overflow-hidden">
                      <PhotoPreview file={file} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => removeGeneralImageFile(i)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"><X className="w-3 h-3"/></button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Box: Variants */}
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b pb-2">
                  <h3 className="font-semibold text-lg">Variants</h3>
                  <Button type="button" variant="secondary" size="sm" onClick={addVariant}><Plus className="w-4 h-4 mr-1"/> Add Color Variant</Button>
                </div>
                
                <input ref={variantFilesRef} type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handleVariantImageChange} className="hidden" />

                {variants.length === 0 && <p className="text-muted-foreground text-sm">No variants added. Please add at least one.</p>}
                {variants.map((v, vIdx) => (
                  <Card key={vIdx} className="bg-secondary/20">
                    <CardContent className="p-4 space-y-4">
                      {/* Variant header */}
                      <div className="flex gap-4 items-end">
                        <div className="flex-1 space-y-1">
                          <label className="text-xs font-semibold">Color Name</label>
                          <Input value={v.color} onChange={e => updateVariant(vIdx, "color", e.target.value)} placeholder="e.g. Midnight Blue"/>
                        </div>
                        <div className="w-16 space-y-1">
                          <label className="text-xs font-semibold">Hex</label>
                          <Input type="color" className="p-1 h-9 w-full" value={v.colorHex} onChange={e => updateVariant(vIdx, "colorHex", e.target.value)} />
                        </div>
                        <Button type="button" variant="ghost" size="icon" onClick={() => removeVariant(vIdx)}><Trash2 className="w-4 h-4 text-destructive"/></Button>
                      </div>

                      {/* Variant Images */}
                      <div className="pt-2">
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-xs font-semibold">Color Images</label>
                          <Button type="button" variant="outline" size="sm" onClick={() => { setActiveVariantUploadIdx(vIdx); variantFilesRef.current?.click(); }}><Upload className="w-3 h-3 mr-1"/> Upload</Button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {v.images?.map((img, i) => (
                            <div key={`v-exist-${i}`} className="relative bg-muted rounded border w-16 h-16 overflow-hidden">
                              <img src={img} className="w-full h-full object-cover" />
                              <button type="button" onClick={() => removeExistingVariantImage(vIdx, i)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"><X className="w-3 h-3"/></button>
                            </div>
                          ))}
                          {variantImageFiles[vIdx]?.map((file, i) => (
                            <div key={`v-new-${i}`} className="relative bg-muted rounded border w-16 h-16 overflow-hidden">
                              <PhotoPreview file={file} className="w-full h-full object-cover" />
                              <button type="button" onClick={() => removeVariantImageFile(vIdx, i)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"><X className="w-3 h-3"/></button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Sizes */}
                      <div>
                        <div className="flex items-center justify-between mb-2 mt-4 bg-muted/50 p-2 rounded">
                          <label className="text-xs font-semibold">Sizes & Stock</label>
                          <Button type="button" variant="ghost" size="sm" onClick={() => addSize(vIdx)}><Plus className="w-3 h-3 mr-1"/> Add Size</Button>
                        </div>
                        <div className="space-y-2">
                          {v.sizes?.map((s, sIdx) => (
                            <div key={sIdx} className="flex gap-2 items-center bg-background p-2 rounded border">
                              <Select value={s.size} onValueChange={v => updateSize(vIdx, sIdx, "size", v)}>
                                <SelectTrigger className="w-[100px] h-8"><SelectValue placeholder="Size" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="S">S</SelectItem>
                                  <SelectItem value="M">M</SelectItem>
                                  <SelectItem value="L">L</SelectItem>
                                  <SelectItem value="XL">XL</SelectItem>
                                  <SelectItem value="XXL">XXL</SelectItem>
                                  <SelectItem value="XXXL">XXXL</SelectItem>
                                  <SelectItem value="FREE">FREE</SelectItem>
                                </SelectContent>
                              </Select>
                              <Input type="number" placeholder="Stock" value={s.stock} onChange={e => updateSize(vIdx, sIdx, "stock", +e.target.value)} className="h-8"/>
                              <Input type="number" placeholder="Price (optional)" value={s.price || ""} onChange={e => updateSize(vIdx, sIdx, "price", +e.target.value)} className="h-8"/>
                              <Button type="button" variant="ghost" size="icon" onClick={() => removeSize(vIdx, sIdx)} className="h-8 w-8"><X className="w-4 h-4 text-destructive"/></Button>
                            </div>
                          ))}
                          {v.sizes?.length === 0 && <p className="text-xs text-muted-foreground p-2">No sizes configured for this color.</p>}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t bg-background">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : editId ? "Update Product" : "Create Product"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

