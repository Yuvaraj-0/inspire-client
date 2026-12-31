import PhotoPreview from "./PhotoPreview";
import { CategoryField } from "./SellerCategories";
import {GenerateButton} from "@/premium/Studio";
import { Plus, ArrowUp, Save, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, saveSellerProduct, type ApiProduct, type ColorVariant, type SizeVariant } from "@/services/api";

type Pictures = { retained: string[]; added: File[] };
interface DraftColor {
  key: string; color?: string; hex?: string; pictures: Pictures;
  sizes: { key: string; value?: SizeVariant }[];
}
function draftColor(v?: ColorVariant): DraftColor {
  return { key: crypto.randomUUID(), color: v?.color, hex: v?.colorHex,
    pictures: { retained: v?.images || [], added: [] },
    sizes: (v?.sizes ?? [undefined]).map(value => ({ key: crypto.randomUUID(), value })) };
}

function Photos({ title, value, change }: { title: string; value: Pictures; change: (p: Pictures)=>void }) {
  function earlier<T>(items:T[], index:number) {
    const copy = [...items];
    copy.splice(index-1,0,...copy.splice(index,1));
    return copy;
  }
  const invalid = value.added.some(f => !["image/jpeg","image/png","image/webp"].includes(f.type) || f.size > 5242880);
  return <div data-help={title==="Product photos"?"product-photos":"color-photos"} className="space-y-2"><label className="block text-sm">{title}
    <Input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => {
      change({...value, added: [...value.added, ...Array.from(e.target.files || [])]}); e.target.value="";
    }} /></label>
    {invalid && <p className="text-destructive text-sm">Use JPEG, PNG or WebP files up to 5 MB each. Remove invalid files to continue.</p>}
    {value.retained.map((url,i)=><div key={url} className="flex flex-wrap items-center gap-2 text-sm">
      <img alt="Saved product photo" src={url} className="h-10 w-10 rounded object-cover" />Saved photo {i+1}
      {i>0 && <Button type="button" variant="ghost" size="sm" aria-label={"Move saved photo "+(i+1)+" earlier"} onClick={()=>change({...value,retained:earlier(value.retained,i)})}><ArrowUp/></Button>}
      <Button type="button" variant="ghost" size="sm" onClick={()=>change({...value,retained:value.retained.filter((_,j)=>j!==i)})}><X/>Remove</Button></div>)}
    {value.added.map((file,i)=><div key={i} className="flex flex-wrap items-center gap-2 text-sm">
      <PhotoPreview file={file} className="h-14 w-14 rounded object-cover"/>
      <span className="max-w-full break-all">New: {file.name}</span>
      {i>0 && <Button type="button" variant="ghost" size="sm" aria-label={"Move new photo "+(i+1)+" earlier"} onClick={()=>change({...value,added:earlier(value.added,i)})}><ArrowUp/></Button>}
      <Button type="button" variant="ghost" size="sm" onClick={()=>change({...value,added:value.added.filter((_,j)=>j!==i)})}><X/>Remove</Button></div>)}
  </div>;
}

export default function ProductEditor({ product, cancel, done, quotaChanged }: {
  product?: ApiProduct; cancel: ()=>void; done: ()=>void; quotaChanged: ()=>void;
}) {
  const [description,setDescription]=useState(()=>{const key="description:"+product?.id;const value=sessionStorage.getItem(key);sessionStorage.removeItem(key);return value??product?.description??""});
  const [photos,setPhotos] = useState<Pictures>({retained:product?.images || [],added:[]});
  const [colors,setColors] = useState(()=>(product?.variants || []).map(draftColor));
  const [progress,setProgress] = useState<number>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  function update(key:string, patch:Partial<DraftColor>) {
    setColors(list=>list.map(v=>v.key===key?{...v,...patch}:v));
  }
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const inputs=new FormData(e.currentTarget);
    const field=(key:string)=>String(inputs.get(key) ?? "").trim();
    const body=new FormData();
    for (const name of ["name","category","description","basePrice"]) body.set(name,field(name));
    const variants=colors.map(v=>({
      color:field(v.key+"color"), colorHex:field(v.key+"hex"), images:v.pictures.retained,
      sizes:v.sizes.map(s=>({size:field(s.key+"size"),stock:Number(field(s.key+"stock")),price:Number(field(s.key+"price"))}))
    }));
    if (!field("name") || !field("category") || variants.some(v=>!v.color || v.sizes.some(s=>!s.size))) {
      setError("Enter a product name, category, and names for each color and size."); return;
    }
    if (new Set(variants.map(v=>v.color.toLowerCase())).size!==variants.length ||
      variants.some(v=>new Set(v.sizes.map(s=>s.size.toLowerCase())).size!==v.sizes.length)) {
      setError("Use distinct colors and distinct size names within each color."); return;
    }
    body.set("variants",JSON.stringify(variants));
    if (product && !photos.retained.length) body.append("existingImages","[]");
    photos.retained.forEach(url=>body.append("existingImages",url));
    photos.added.forEach(file=>body.append("images",file));
    colors.forEach((v,index)=>v.pictures.added.forEach(file=>body.append("variantImages_"+index,file)));
    const files = [photos,...colors.map(c=>c.pictures)].flatMap(group=>group.added);
    if (files.length > 20) {setError("Choose up to 20 new photos per save.");return;}
    if (files.some(f => !["image/jpeg","image/png","image/webp"].includes(f.type) || f.size > 5242880)) {
      setError("Check the highlighted photos before saving.");return;
    }
    setBusy(true); setError(""); setProgress(files.length ? 0 : undefined);
    try { await saveSellerProduct(body,product?.id,files.length ? setProgress : undefined); done(); }
    catch(err) {
      if (err instanceof ApiError && err.status===402) {
        setError("Product limit reached. Remove a product before adding another."); quotaChanged();
      } else setError(err instanceof Error?err.message:"Could not save product");
    } finally {setBusy(false);}
  }
  return <form onSubmit={submit} className="sd-panel sd-pad sd-editor">
    <fieldset disabled={busy} className="space-y-4"><legend className="mb-4 font-heading text-xl">{product?"Edit product":"New product"}</legend>
      <label className="block">Product name<Input name="name" defaultValue={product?.name} required /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <CategoryField initial={product?.category}/>
        <label>Base price (₹)<Input type="number" min="0" step="0.01" name="basePrice" defaultValue={product?.basePrice} required /></label></div>
      <label className="block">Description<Textarea name="description" value={description} onChange={e=>setDescription(e.target.value)} /></label><GenerateButton apply={setDescription}/>
      <Photos title="Product photos" value={photos} change={setPhotos}/>
      {colors.map((v,index)=><fieldset key={v.key} className="space-y-3 rounded border p-3"><legend>Variant {index+1}</legend>
        <div className="grid gap-3 sm:grid-cols-2"><label>Color name<Input required name={v.key+"color"} defaultValue={v.color}/></label>
          <label data-help="swatch">Swatch<Input type="color" name={v.key+"hex"} defaultValue={v.hex||"#000000"}/></label></div>
        <Photos title="Variant photos" value={v.pictures} change={pictures=>update(v.key,{pictures})}/>
        {v.sizes.map(s=><div key={s.key} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
          <label data-help="size">Size<Input required name={s.key+"size"} defaultValue={s.value?.size}/></label>
          <label>Stock<Input required type="number" min="0" step="1" name={s.key+"stock"} defaultValue={s.value?.stock ?? 0}/></label>
          <label>Price (₹)<Input required type="number" min="0" step="0.01" name={s.key+"price"} defaultValue={s.value?.price}/></label>
          <Button type="button" variant="ghost" onClick={()=>update(v.key,{sizes:v.sizes.filter(x=>x.key!==s.key)})}><X/>Remove size</Button></div>)}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" data-help="sizes" onClick={()=>update(v.key,{sizes:[...v.sizes,{key:crypto.randomUUID()}]})}><Plus/>Add size</Button>
          {index>0 && <Button type="button" variant="outline" onClick={()=>{
            const next=[...colors]; [next[index-1],next[index]]=[next[index],next[index-1]]; setColors(next);
          }}><ArrowUp/>Move up</Button>}
          <Button type="button" variant="ghost" onClick={()=>setColors(colors.filter(x=>x.key!==v.key))}><Trash2/>Remove color</Button>
        </div></fieldset>)}
      <Button type="button" variant="outline" data-help="add-color" disabled={colors.length>=10} onClick={()=>setColors([...colors,draftColor()])}><Plus/>Add color</Button>
      {busy && progress !== undefined && <div role="status" className="space-y-1 text-sm">
        {progress < 100 ? "Uploading photos · "+progress+"%" : "Processing photos and saving product…"}
        <progress aria-label="Photo upload" className="block w-full" value={progress} max={100}/>
      </div>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="flex gap-2"><Button type="submit" data-help="product-save"><Save/>{busy?"Saving…":"Save product"}</Button><Button type="button" variant="ghost" onClick={cancel}>Cancel</Button></div>
    </fieldset></form>;
}
