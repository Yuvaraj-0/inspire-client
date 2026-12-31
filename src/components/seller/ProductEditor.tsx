import {Builder} from "@/designs/Builder";
import type {Config} from "@/designs/model";
import {ProductReturns} from "@/returns/Settings";
import type {Rule} from "@/returns/terms";
import { Field } from "./fields/Field";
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

function Photos({ title, value, change, row }: { row?:string; title: string; value: Pictures; change: (p: Pictures)=>void }) {
  function earlier<T>(items:T[], index:number) {
    const copy = [...items];
    copy.splice(index-1,0,...copy.splice(index,1));
    return copy;
  }
  const invalid = value.added.some(f => !["image/jpeg","image/png","image/webp"].includes(f.type) || f.size > 5242880);
  return <div data-help={title === "Product photos" ? "product-photos" : "color-photos"} className="space-y-2"><Field row={row} guide={title==="Product photos" ? "product.photos" : "product.variantPhotos"} className="block text-sm">{title}
    <Input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => {
      change({...value, added: [...value.added, ...Array.from(e.target.files || [])]}); e.target.value="";
    }} /></Field>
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
  const original=product?.personalization;
  const [personal,setPersonal]=useState<Config>();
  const [rule,setRule]=useState<Rule>(product?.returnRule||{mode:"inherit"});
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
    if(Number(e.currentTarget.dataset.pictures)>0){setError("Wait for the mockup or example upload to finish.");return}
    const body=new FormData();
    if(personal) body.set("personalization",JSON.stringify(personal.mode==="off"&&personal.version?{version:personal.version,mode:"off"}:personal));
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
    body.set("returnRule",JSON.stringify(rule));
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
      <Field guide="product.name" className="block">Product name<Input name="name" defaultValue={product?.name} required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <CategoryField initial={product?.category}/>
        <Field guide="product.basePrice">Base price (₹)<Input type="number" min="0" step="0.01" name="basePrice" defaultValue={product?.basePrice} required /></Field></div>
      <ProductReturns rule={rule} set={setRule}/>
      <Builder product={product} value={personal??(original?.mode==="paused"?undefined:original)} update={setPersonal}/>
      <Field guide="product.description" className="block">Description<Textarea name="description" value={description} onChange={e=>setDescription(e.target.value)} /></Field><GenerateButton apply={setDescription}/>
      <Photos title="Product photos" value={photos} change={setPhotos}/>
      {colors.map((v,index)=><fieldset key={v.key} className="space-y-3 rounded border p-3"><legend>Variant {index+1}</legend>
        <div data-help="swatch" className="grid gap-3 sm:grid-cols-2"><Field row={v.key} guide="product.color">Color name<Input required name={v.key+"color"} defaultValue={v.color}/></Field>
          <Field row={v.key} guide="product.hex">Swatch<Input type="color" name={v.key+"hex"} defaultValue={v.hex||"#000000"}/></Field></div>
        <Photos row={v.key} title="Variant photos" value={v.pictures} change={pictures=>update(v.key,{pictures})}/>
        {v.sizes.map(s=><div key={s.key} data-help="size" className="grid grid-cols-2 items-end gap-2 sm:grid-cols-4">
          <Field row={s.key} guide="product.size">Size<Input required name={s.key+"size"} defaultValue={s.value?.size}/></Field>
          <Field row={s.key} guide="product.stock">Stock<Input required type="number" min="0" step="1" name={s.key+"stock"} defaultValue={s.value?.stock ?? 0}/></Field>
          <Field row={s.key} guide="product.price">Price (₹)<Input required type="number" min="0" step="0.01" name={s.key+"price"} defaultValue={s.value?.price}/></Field>
          <Button type="button" variant="ghost" onClick={()=>update(v.key,{sizes:v.sizes.filter(x=>x.key!==s.key)})}><X/>Remove size</Button></div>)}
        <div data-help="sizes" className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={()=>update(v.key,{sizes:[...v.sizes,{key:crypto.randomUUID()}]})}><Plus/>Add size</Button>
          {index>0 && <Button type="button" variant="outline" onClick={()=>{
            const next=[...colors]; [next[index-1],next[index]]=[next[index],next[index-1]]; setColors(next);
          }}><ArrowUp/>Move up</Button>}
          <Button type="button" variant="ghost" onClick={()=>setColors(colors.filter(x=>x.key!==v.key))}><Trash2/>Remove color</Button>
        </div></fieldset>)}
      <p className="text-xs leading-5 text-slate-600">{colors.length
        ? "Each size has its own price and available stock. Use One size for items without size options."
        : "Selling different colors or sizes? Add a color to set stock and prices for each size. Skip this for a simple product."}</p>
      <Button data-help="add-color" type="button" variant="outline" disabled={colors.length>=10} onClick={()=>setColors([...colors,draftColor()])}><Plus/>Add color</Button>
      {busy && progress !== undefined && <div role="status" className="space-y-1 text-sm">
        {progress < 100 ? "Uploading photos · "+progress+"%" : "Processing photos and saving product…"}
        <progress aria-label="Photo upload" className="block w-full" value={progress} max={100}/>
      </div>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="flex gap-2"><Button data-help="product-save" type="submit"><Save/>{busy?"Saving…":"Save product"}</Button><Button type="button" variant="ghost" onClick={cancel}>Cancel</Button></div>
    </fieldset></form>;
}
