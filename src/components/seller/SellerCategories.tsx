import { Guided } from "./fields/Field";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { changeSellerCategory, sellerCategories, type SellerCategory } from "@/services/api";
import { useSellerData } from "./sellerData";

type Change = (previous: string | undefined, next: string) => void;
type Action = { mode: "rename" | "delete"; item: SellerCategory };

function CategoryList({
  changed,
  busy,
  setBusy,
}: {
  changed: Change;
  busy: boolean;
  setBusy: (busy: boolean) => void;
}) {
  const categories = useSellerData("categories", sellerCategories);
  const { user } = useAuth();
  const cache = useQueryClient();
  const [action, setAction] = useState<Action>();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const previous = action?.item.name;
  const deleting = action?.mode === "delete";

  function edit(next?: Action) {
    setAction(next);
    setName(next?.item.name || "");
    setError("");
    setStatus("");
  }

  async function save() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    setStatus("");
    const next = name.trim().toLowerCase();
    try {
      const updated = await changeSellerCategory(
        deleting ? "DELETE" : action ? "PUT" : "POST",
        next,
        deleting ? undefined : previous,
      );
      const key = ["seller", user?.id, "categories"];
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData(key, updated);
      if (action?.mode === "rename" && action.item.count) {
        void cache.invalidateQueries({ queryKey: ["seller", user?.id, "products"] });
        void cache.invalidateQueries({ queryKey: ["seller", user?.id, "website"] });
        void cache.invalidateQueries({ queryKey: ["public-store"] });
      }
      edit();
      setStatus(deleting ? "Category deleted." : previous ? "Category renamed." : "Category added.");
      changed(previous, deleting ? "" : next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save the category. Try again.");
      void categories.refetch();
    } finally {
      setBusy(false);
    }
  }
  if (categories.isError)
    return (
      <p role="alert" className="text-sm">
        Couldn’t load categories.{" "}
        <Button type="button" variant="link" onClick={() => categories.refetch()}>
          Retry
        </Button>
      </p>
    );
  if (!categories.data) return <p role="status">Loading categories…</p>;

  return (
    <>
      <form
        className="space-y-3 rounded-xl bg-slate-50 p-3 text-sm"
        onSubmit={(e) => {
          // The dialog is portalled, but submit events still bubble to the product form.
          e.stopPropagation();
          e.preventDefault();
          void save();
        }}
      >
        {deleting ? (
          <p className="break-words">Delete “{previous}” from your categories?</p>
        ) : (
          <>
            <Guided inline guide="product.categoryName"><label className="block font-semibold" htmlFor="category-name">
              {action ? "Category name" : "New category"}
            </label></Guided>
            <Input
              key={previous || ""}
              id="category-name"
              className="rounded-lg border-slate-300 bg-white"
              autoFocus={!!action}
              disabled={busy}
              maxLength={150}
              value={name}
              placeholder="For example, Shoes"
              onChange={(e) => setName(e.target.value)}
              required
            />
            {action && action.item.count > 0 && (
              <p className="break-words text-xs text-slate-600">
                Renaming “{previous}” will also update {action.item.count}{" "}
                {action.item.count === 1 ? "product" : "products"}.
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            className={deleting ? "rounded-lg" : "rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"}
            variant={deleting ? "destructive" : "default"}
            disabled={busy || !name.trim() || (!deleting && name.trim().toLowerCase() === previous)}
          >
            {!action && <Plus />}
            {busy ? "Saving…" : deleting ? "Confirm deletion" : action ? "Save name" : "Add category"}
          </Button>
          {action && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => edit()}>
              Cancel
            </Button>
          )}
        </div>
        {error && (
          <p className="text-red-700" role="alert">
            {error}
          </p>
        )}
        {status && (
          <p className="text-emerald-700" role="status">
            {status}
          </p>
        )}
      </form>
      {categories.data.length > 0 ? (
        <ul className="max-h-[35dvh] divide-y overflow-y-auto" aria-label="Store categories">
          {categories.data.map((item) => (
            <li key={item.name} className="flex items-center gap-1 py-2">
              <div className="mr-auto min-w-0">
                <p className="break-words text-sm font-semibold capitalize">{item.name}</p>
                <p className="text-xs text-slate-500">
                  {item.count} {item.count === 1 ? "product" : "products"}
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busy}
                className="shrink-0 rounded-lg text-indigo-700"
                title="Rename"
                aria-label={"Rename " + item.name}
                onClick={() => edit({ mode: "rename", item })}
              >
                <Pencil />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busy || item.count > 0}
                className="shrink-0 rounded-lg text-rose-700"
                title={item.count ? "Move products first" : "Delete"}
                aria-label={"Delete " + item.name}
                onClick={() => edit({ mode: "delete", item })}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">Add your first category to organize products in this store.</p>
      )}
    </>
  );
}

export function CategoryManager({ onChange, inline = false }: { onChange?: Change; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) setOpen(value);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={inline ? "link" : "outline"}
          className={inline ? "h-auto p-0 text-indigo-700" : ""}
          aria-label="Manage categories"
        >
          <Tags />
          {inline ? "Manage" : "Manage categories"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sd-dialog max-h-[90dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 sm:rounded-2xl sm:p-6">
        <div className="space-y-2">
          <DialogTitle className="flex items-center gap-2 pr-5 text-xl">
            <Tags className="text-indigo-600" />
            Manage categories
          </DialogTitle>
          <DialogDescription className="text-slate-600">
            Group similar items so shoppers can filter products and browse collections. Add a name below or use the pencil to rename a group across all its products. Move products out before deleting a category.
          </DialogDescription>
        </div>
        <CategoryList
          busy={busy}
          setBusy={setBusy}
          changed={(previous, next) => {
            onChange?.(previous, next);
            if (inline && !previous) setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

export function CategoryField({ initial = "" }: { initial?: string }) {
  const categories = useSellerData("categories", sellerCategories);
  const [value, setValue] = useState(initial);
  const choices = categories.data ?? (initial ? [{ name: initial, count: 1 }] : []);
  const empty = categories.data?.length === 0;
  return (
    <div className="min-w-0" data-help="category">
      <div className="flex items-center justify-between gap-1">
        <Guided inline guide="product.category"><label htmlFor="product-category">Category</label></Guided>
        <CategoryManager
          inline
          onChange={(previous, next) =>
            setValue((current) => (!previous || current === previous ? next : current))
          }
        />
      </div>
      <select
        id="product-category"
        className="mt-1.5 w-full"
        name="category"
        value={value}
        required
        onChange={(e) => setValue(e.target.value)}
      >
        <option value="">
          {categories.isPending ? "Loading categories…" : empty ? "Add a category first" : "Select a category"}
        </option>
        {choices.map(({ name }) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      {empty && <p className="mt-1 text-xs text-slate-600">Choose Manage to add your first category.</p>}
      {categories.isError && (
        <p role="alert">
          Couldn’t load categories.{" "}
          <Button type="button" variant="link" onClick={() => categories.refetch()}>
            Retry
          </Button>
        </p>
      )}
    </div>
  );
}
