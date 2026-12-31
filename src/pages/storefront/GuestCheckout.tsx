import {privateCheckout} from "@/returns/access";
import {ItemPolicy} from "@/returns/policy";
import { sessionToken } from "@/lib/sessionToken";
import {pay,simulation} from "@/premium/pay";
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import TrackingPrompt from "./TrackingPrompt";
import WhatsAppReceipt from "./WhatsAppReceipt";
import { ArrowLeft, ArrowRight, Banknote, Check, ChevronDown, CircleUserRound, LoaderCircle, MapPin, Package, ShoppingBag } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { authPage } from "@/lib/authDestination";
import { ApiError, checkoutQuote, placeGuestOrder, type CheckoutQuote, type Confirmation, type Delivery } from "@/services/api";
import { useProfile, type Address } from "./account/data";
import { EmptyCart } from "./CartCheckout";
import DeliveryLocation from "./DeliveryLocation";
import { useDeliveryPin } from "./useDeliveryPin";
import { lineKey, money, useShop } from "./Storefront";
import "./checkout.css";

const blank: Delivery = {
  name: "", phone: "", email: "", address: "", city: "", state: "", pincode: "",
  phone2: "", landmark: "", deliveryInstructions: "",
};
const keys = Object.keys(blank) as (keyof Delivery)[];
const phoneValid = (s: string) => /^\+?[\d ()-]+$/.test(s) && /^\d{7,15}$/.test(s.replace(/\D/g, ""));
type Errors = Partial<Record<keyof Delivery, string>>;

function validate(values: Delivery, whatsapp: boolean) {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = "Enter your full name.";
  if (!phoneValid(values.phone.trim())) errors.phone = "Enter a valid phone number.";
  if ((!whatsapp || values.email.trim()) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (!values.address.trim()) errors.address = "Enter your street address.";
  if (!values.city.trim()) errors.city = "Enter your city.";
  if (!values.state.trim()) errors.state = "Enter your state.";
  if (!/^[1-9]\d{5}$/.test(values.pincode.trim())) errors.pincode = "Enter a six-digit PIN code.";
  if ((whatsapp || values.phone2.trim()) && !phoneValid(values.phone2.trim())) errors.phone2 = "Enter a valid alternative number.";
  for (const key of keys) if (/[<>]/.test(values[key])) errors[key] = "Remove angle brackets.";
  return errors;
}

// A single tab-local handoff is used only when leaving checkout to sign in.
const handoffKey = "store-checkout-sign-in";
function restoreDelivery(key: string, email: string) {
  const values = { ...blank };
  try {
    const saved = JSON.parse(sessionStorage.getItem(handoffKey) || "null");
    if (saved?.key === key && saved.expires > Date.now()) {
      for (const field of keys) if (typeof saved.delivery?.[field] === "string") values[field] = saved.delivery[field];
    }
  } catch { /* A blocked or malformed session must not prevent guest checkout. */ }
  if (!values.email.trim()) values.email = email;
  return values;
}

function Summary({ quote, confirmed,online }: {online?:string; quote: Pick<CheckoutQuote, "items" | "totalAmount"|"discount"|"returns"|"windows">; confirmed?: boolean }) {
  const { website, root } = useShop();
  const {labels}=website;
  return <>
    <h2 data-copy="summaryTitle"><ShoppingBag size={20}/>{labels?.summaryTitle || "Order summary"}</h2>
    <ul className="co-items">{quote.items.map((item,i) =>
      <li key={lineKey(item)+":"+i}>
        <div className="co-photo">{item.image ? <img src={item.image} alt=""/> : <Package size={22}/>}</div>
        <div><strong>{item.name}</strong>
          {(item.designId||item.personalized)&&<small>Personalized · design {i+1}</small>}
          <small>{[item.color, item.size].filter(Boolean).join(" / ")}</small>
          <small>{item.quantity} × {money(item.price)}</small>
        </div>
        <strong>{money(item.lineAmount)}</strong>
        {!confirmed&&<div className="col-span-full"><ItemPolicy website={{...website,returns:quote.returns}} root={root} windows={quote.windows?.[i]}/></div>}
      </li>)}</ul>
    {quote.discount&&<div><p>Subtotal {money(quote.discount.subtotal)}</p><p>{quote.discount.code} −{money(quote.discount.amount)}</p><p>Delivery ₹0</p></div>}
    <div className="co-total"><span>Total</span><strong>{money(quote.totalAmount)}</strong></div>
    {online?<p>{online==="simulation"?simulation:online==="razorpay"?(confirmed?"Paid via Razorpay":"Pay securely via Razorpay"):"Razorpay test checkout"}</p>:<div className="co-payment"><Banknote size={23}/><div><strong>Cash on delivery</strong>
      <small>{confirmed ? "Pay " + money(quote.totalAmount) + " on delivery." : "Pay when you receive your order."}</small>
    </div></div>}
  </>;
}

type Receipt = { signedIn: boolean; confirmation: Confirmation; delivery: Delivery };
function OrderConfirmed({ receipt }: { receipt: Receipt }) {
  const { root, website: { labels } } = useShop();
  const { confirmation, delivery } = receipt;
  const { user } = useAuth();
  const guestLink = confirmation.guestTrackingKey && root + "/track/" + confirmation.orderId + "#" + confirmation.guestTrackingKey;
  useEffect(() => { window.scrollTo(0,0); }, []);
  return <section className="co-wrap co-confirm">
    <div className="co-panel">
      <div className="co-success"><Check size={30} strokeWidth={2.5}/></div>
      <h1>Order confirmed</h1>
      <p>Thank you, {delivery.name.trim()}. Your order has been received.</p>
      {labels?.thankYou && <p className="sf-page-note">{labels.thankYou}</p>}
      <div className="co-reference">Order number <b>#{confirmation.orderId}</b>
        <span>{confirmation.status}</span>
      </div>
      {!receipt.signedIn && !user && confirmation.guestTrackingKey &&
        <TrackingPrompt id={confirmation.orderId} receiptKey={confirmation.guestTrackingKey} whatsapp={!!confirmation.whatsappNumber}/>}
      {confirmation.whatsappNumber && <WhatsAppReceipt confirmation={confirmation} delivery={delivery}/>}
      <h2><MapPin size={19}/>Delivery address</h2>
      <p>{[delivery.address,delivery.landmark,delivery.city,delivery.state,delivery.pincode].filter(v => v.trim()).join(", ")}</p>
      {guestLink && <>
        <p className="my-3 text-sm">Bookmark your private tracking page to check this delivery later. Anyone with the link can see shipment updates.</p>
        <Link id="receipt-tracking" className="sf-button mr-2" to={guestLink}>{labels?.trackOrder || "Track order"}</Link>
      </>}
      {confirmation.status && receipt.signedIn && <Link className="sf-button mr-2" to={root+"/account/orders/"+confirmation.orderId+"/track"}>{labels?.trackOrder || "Track order"}</Link>}
      <Link className="sf-button" to={root}>{labels?.continueShopping || "Continue shopping"} <ArrowRight size={17}/></Link>
    </div>
    <aside className="co-panel"><Summary quote={confirmation} online={confirmation.paymentMethod==="cod"?undefined:confirmation.paymentMethod} confirmed/></aside>
  </section>;
}

function CheckoutHeading() {
  const { root, website: { labels } } = useShop();
  return <>
    <Link to={root + "/cart"} className="co-back"><ArrowLeft size={15}/>{labels?.backToCart || "Back to cart"}</Link>
    <h1>{labels?.checkoutTitle || "Checkout"}</h1>
    {labels?.checkoutNote && <p className="sf-page-note">{labels.checkoutNote}</p>}
  </>;
}

function DeliveryFields({ field, busy, location, pinControl, children, whatsapp }: {
  whatsapp: boolean;
  field: (key: keyof Delivery, label: string, limit: number, auto: string, multiline?: boolean) => ReactNode;
  busy: boolean;
  location?: ReactNode;
  pinControl?: ReactNode;
  children?: ReactNode;
}) {
  const { website: { labels } } = useShop();
  return (
    <fieldset className="co-form" disabled={busy}>
      <section className="co-panel">
        <h2 data-copy="contactDetails"><CircleUserRound size={20}/>{labels?.contactDetails || "Contact details"}</h2>
        {children}
        {field("name","Full name",120,"name")}
        <div className="co-pair">
          {whatsapp ? field("phone","Primary mobile number",32,"tel") : field("email","Email address",254,"email")}
          {whatsapp ? field("phone2","Second mobile number",32,"off") : field("phone","Phone number",32,"tel")}
        </div>
        {whatsapp && field("email","Email address (optional)",254,"email")}
      </section>
      <section className="co-panel">
        <h2 data-copy="deliveryDetails"><MapPin size={20}/>{labels?.deliveryDetails || "Delivery details"}</h2>
        {location}
        {field("address","Delivery address",1000,"street-address",true)}
        <div className="co-pair co-location">
          {field("city","City",100,"address-level2")}
          {field("state","State",100,"address-level1")}
          {field("pincode","Postal code (PIN)",6,"postal-code")}
        </div>
        {pinControl}
        <details className="co-extra">
          <summary>Additional details (optional)<ChevronDown size={17}/></summary>
          <div className="co-pair">
            {!whatsapp && field("phone2","Alternative phone",32,"off")}
            {field("landmark","Landmark",200,"off")}
          </div>
          {field("deliveryInstructions","Delivery instructions",500,"off",true)}
        </details>
      </section>
    </fieldset>
  );
}

// Render the same presentation without customer data, quote requests or a submit handler.
export function CheckoutPreview() {
  const { basket } = useShop();
  const items = basket.lines.map(line => ({ ...line, lineAmount: line.price * line.quantity }));
  return <div className="co-page">
    <CheckoutHeading/>
    <div className="co-wrap">
      <DeliveryFields whatsapp={false} busy field={(_, label, _limit, _auto, multiline) =>
        <div className="co-field"><span>{label}</span>{multiline ? <Textarea disabled/> : <Input disabled/>}</div>
      }/>
      <aside className="co-panel co-summary">
        <Summary quote={{ items, totalAmount: items.reduce((sum, item) => sum + item.lineAmount, 0) }}/>
        <button type="button" className="sf-button" disabled>Place order <ArrowRight size={18}/></button>
      </aside>
    </div>
  </div>;
}

export default function GuestCheckout() {
  const { store, root, basket, clear,website } = useShop();
  const [params] = useSearchParams();
  const whatsapp = params.get("via") === "whatsapp";
 const [draft,edit]=useState(""),[code,apply]=useState(""),[payment,choosePayment]=useState(false),[outcome,simulate]=useState("successful")
 const premium=website.features?.premiumTools
 const online=payment && !whatsapp?website.features?.online:null
 const coupon=premium?code:""
  const { user, token, logout } = useAuth();
  const key = store.id + ":" + basket.requestId;
  const [delivery, setDelivery] = useState(() => restoreDelivery(key, whatsapp ? "" : user?.email || ""));
  const [locationRevision, resetLocation] = useState(0);
  const { pin, locating, control } = useDeliveryPin([key, user?.id, locationRevision].join(":"), delivery);
  const profile = useProfile();
  const filled = useRef(false);
  function choose(a: Address) {
    resetLocation(n => n + 1);
    setDelivery(old=>({...old, name:a.name,phone:a.phone,phone2:a.phone2,address:a.address,
      city:a.city,state:a.state,pincode:a.pincode,landmark:a.landmark,deliveryInstructions:a.deliveryInstructions}));
    setErrors({}); setError("");
  }
  useEffect(()=>{
    if (!profile.data || filled.current) return;
    filled.current = true;
    const { name, phone, addresses } = profile.data;
    const preferred = addresses.find(a=>a.isDefault);
    setDelivery(old => {
      const next = {...old};
      // Don't combine a partially entered destination with a saved household's address.
      const started = [old.address,old.city,old.state,old.pincode,old.phone2,old.landmark,old.deliveryInstructions].some(Boolean);
      const source = !started && preferred ? preferred : {name, phone};
      for (const field of keys) {
        if (!next[field] && field in source) next[field]=(source as Partial<Delivery>)[field] || "";
      }
      return next;
    });
  },[profile.data]);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const lines = basket.lines.map(({ productId, color, size, quantity, designId, designRevision }) => ({ productId, color, size, quantity,designId,designRevision }));
  const quote = useQuery({
    queryKey: ["checkout-quote", store.id, basket.requestId,coupon,user?.id],
    queryFn: ({ signal }) => checkoutQuote(store.slug, lines, signal,coupon),
    enabled: lines.length > 0 && !receipt,
    retry: false, refetchOnWindowFocus: false, gcTime: 0,
  });

  useEffect(() => {
    try { sessionStorage.removeItem(handoffKey); } catch { /* Storage unavailable. */ }
    window.scrollTo(0,0);
  }, []);

  function rememberDelivery() {
    try {
      sessionStorage.setItem(handoffKey, JSON.stringify({ key, delivery, expires: Date.now() + 20 * 60_000 }));
    } catch { /* The cart is separate from the optional sign-in handoff. */ }
  }

  useEffect(()=>{
    function prepareSignIn() { rememberDelivery(); }
    window.addEventListener("checkout-sign-in",prepareSignIn);
    return ()=>window.removeEventListener("checkout-sign-in",prepareSignIn);
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || locating || !quote.data || quote.isFetching || quote.isError) return;
    const invalid = validate(delivery, whatsapp);
    setErrors(invalid); setError("");
    const first = keys.find(k => invalid[k]);
    if (first) {
      const field = event.currentTarget.elements.namedItem(first) as HTMLElement;
      const details = field.closest("details");
      if (details) details.open = true;
      field.focus();
      return;
    }
    if (sessionToken() !== token) {
      setError("Your session changed. Sign in again or continue as a guest.");
      setExpired(true);
      return;
    }
    if(lines.some(l=>l.designId)){
      try{
        const current=JSON.parse(localStorage.getItem("public-store-cart:"+store.id)||"null");
        if(current?.requestId!==basket.requestId){setError("Your cart changed in another tab. Refresh to review it before ordering.");return}
      }catch{setError("Allow browser storage to review this cart before ordering.");return}
    }
    submitting.current = true;
    setBusy(true);
    try {
      const destination = pin ? { ...delivery, deliveryPin: pin } : delivery;
      const credential=user?undefined:await privateCheckout(store.id,basket.requestId);
      const confirmation = online
        ? await pay(store.slug, basket.requestId, destination, lines, quote.data.quoteId, coupon, outcome, online,credential?.proof)
        : await placeGuestOrder(store.slug, basket.requestId, destination, lines, quote.data.quoteId, coupon, whatsapp,credential?.proof);
      if(confirmation.guestTrackingKey)credential?.save(confirmation.orderId);
      setReceipt({ confirmation, delivery, signedIn: !!user });
      clear(basket.requestId);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && user) setExpired(true);
      if (err instanceof ApiError && err.status === 409) void quote.refetch();
      setError(err instanceof Error ? err.message : "Could not place your order. Please try again.");
    } finally { setBusy(false); submitting.current = false; }
  }

  function field(name: keyof Delivery, label: string, maxLength: number, autoComplete: string, multiline = false) {
    const optional = (whatsapp ? ["email","landmark","deliveryInstructions"] : ["phone2","landmark","deliveryInstructions"]).includes(name);
    const props = {
      id: "co-"+name, name, value: delivery[name], maxLength, autoComplete, required: !optional,
      "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? "err-"+name : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (["city", "state", "pincode"].includes(name)) resetLocation(n => n + 1);
        setDelivery({ ...delivery, [name]: event.target.value });
        setErrors({ ...errors, [name]: undefined });
        setError("");
      },
    };
    const type = name.startsWith("phone") ? "tel" : name === "email" ? "email" : "text";
    return <div className="co-field">
      <label htmlFor={props.id}>{label}</label>
      {multiline ? <Textarea {...props} rows={2}/> : <Input {...props} type={type} inputMode={name === "pincode" ? "numeric" : undefined}/>}
      {errors[name] && <span className="co-error" id={"err-"+name}>{errors[name]}</span>}
    </div>;
  }

  if (receipt) return <OrderConfirmed receipt={receipt}/>;
  if (!lines.length) return <EmptyCart/>;
  const hasErrors = Object.values(errors).some(Boolean);
  return <div className="co-page">
    <CheckoutHeading/>
    <div className="co-login">
      <CircleUserRound size={19}/>
      {user && !expired ? <span>Signed in as <strong>{user.email}</strong></span> :
        <span>Already have an account? <Link onClick={rememberDelivery} to={authPage("/signin",root+"/checkout"+(whatsapp ? "?via=whatsapp" : ""))}>Sign in</Link></span>}
      {expired && <button type="button" onClick={() => { logout(); setDelivery({...blank}); setExpired(false); setError(""); }}>Sign out and continue as a guest</button>}
    </div>
    <form className="co-wrap" onSubmit={submit} noValidate>
      <DeliveryFields whatsapp={whatsapp} field={field} busy={busy} pinControl={control} location={!busy && <DeliveryLocation
        key={key + ":" + locationRevision}
        hasAddress={!!(delivery.address || delivery.city || delivery.state || delivery.pincode ||
          delivery.landmark || delivery.deliveryInstructions)}
        apply={area => {
          setDelivery(old => ({ ...old, ...area, address:"", landmark:"", deliveryInstructions:"" }));
          setErrors(old => ({...old, city:undefined, state:undefined, pincode:undefined}));
          setError("");
        }}
      />}>
          {!!profile.data?.addresses.length && <div className="co-field">
            <label htmlFor="saved-address">Use a saved address</label>
            <select id="saved-address" className="w-full" value="" onChange={e=>{
              const address=profile.data?.addresses.find(a=>a.id===e.target.value);
              if(address) choose(address);
            }}>
              <option value="" disabled>Select to fill delivery details</option>
              {profile.data.addresses.map(a=><option key={a.id} value={a.id}>{a.label} · {a.address}, {a.city}</option>)}
            </select></div>}
      </DeliveryFields>
      <aside className="co-panel co-summary">
        {premium&&<fieldset className="px-shop px-box" disabled={busy}>
 <label>Coupon code<input value={draft} disabled={!!code} onChange={e=>edit(e.target.value.toUpperCase())}/></label><button type="button" disabled={!draft.trim()&&!code} onClick={()=>{apply(code?"":draft.trim());setError("")}}>{code?"Remove coupon":"Apply coupon"}</button>
 {!whatsapp && website.features?.online&&<><label>Payment method<select value={payment?"online":"cod"} onChange={e=>{choosePayment(e.target.value==="online");setError("")}}><option value="cod">Cash on delivery</option><option value="online">{website.features.online==="simulation"?"Online payment simulation":website.features.online==="razorpay"?"UPI, cards or net banking via Razorpay":"Razorpay test checkout"}</option></select></label>
 {online==="razorpay_test"&&<p role="status">Test order only. No money will be collected. Use Razorpay test details only.</p>}
 {online==="simulation"&&<label>Simulation result<select value={outcome} onChange={e=>simulate(e.target.value)}>{["successful","failed","cancelled","pending"].map(v=><option key={v}>{v}</option>)}</select></label>}</>}</fieldset>}
 {quote.isError ? <div role="alert">{quote.error.message}
          <button className="co-retry" type="button" onClick={() => quote.refetch()}>Retry</button></div> :
          quote.data ? <Summary quote={quote.data} online={online||undefined}/> : <p role="status">Checking prices and stock…</p>}
        {whatsapp && <div className="co-wa">
          <strong>WhatsApp order · Cash on delivery</strong>
          <p>Place your order here first. You can then review and send your contact details, address, items and order link to the seller in WhatsApp.</p>
          <Link className="underline" to={root+"/checkout"}>Use regular checkout</Link>
        </div>}
        {!user&&<small>Keep your private tracking link and use this browser for returns. If you change devices, contact the seller.</small>}
        {(error || hasErrors) && <p role="alert" className="co-error">{error || "Check the highlighted fields before placing your order."}</p>}
        <button type="submit" className="sf-button" disabled={busy || locating || expired || !quote.data || quote.isFetching || quote.isError}>
          {busy ? <><LoaderCircle className="animate-spin" size={18}/>Placing order…</> : <>{whatsapp ? "Place WhatsApp order" : online==="razorpay"?"Pay with Razorpay":"Place order"} <ArrowRight size={18}/></>}
        </button>
      </aside>
    </form>
  </div>;
}
