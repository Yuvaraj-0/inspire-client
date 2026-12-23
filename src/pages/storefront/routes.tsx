import { lazy, Suspense } from "react";
import { Outlet, Route } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { AuthProvider } from "@/context/AuthContext";
import { ContinueCheckout, PlatformSignIn } from "./DomainRouter";
import { Wishlist } from "@/premium/Wishlist";
import { customHost } from "@/lib/domain";
import Storefront, { Catalog, AllProducts, StoreDetails } from "./Storefront";
import StorefrontProduct from "./ProductPage";
import { StoreCart } from "./CartCheckout";
import GuestCheckout from "./GuestCheckout";
const GuestTracking = lazy(() => import("./account/GuestTracking"));
const CustomerAccount = lazy(() => import("./account/Account"));

export function storeRoutes() {
  return (
    <Route path="/s/:slug" element={<AuthProvider><Sonner/><Storefront /></AuthProvider>}>
      <Route path="track/:id" element={<Suspense fallback={<p role="status">Loading tracking…</p>}><GuestTracking/></Suspense>}/>
      <Route path="account/wishlist" element={<Wishlist/>}/>
      {customHost ? <Route path="signin" element={<PlatformSignIn/>}/> : <Route path="continue-checkout" element={<ContinueCheckout/>}/>}
      <Route path="account/*" element={customHost ? <PlatformSignIn/> : <Suspense fallback={<p role="status">Loading account…</p>}><CustomerAccount/></Suspense>}/>
      <Route index element={<Catalog />} />
      <Route path="products" element={<AllProducts />} />
      <Route path="about" element={<StoreDetails />} />
      <Route path="contact" element={<StoreDetails />} />
      {["faq","shipping-policy","return-policy","privacy-policy","terms"].map(path =>
        <Route key={path} path={path} element={<StoreDetails/>}/> )}
      <Route element={<div className="sf-detail space-y-6"><Outlet /></div>}>
        <Route path="products/:id" element={<StorefrontProduct />} />
        <Route path="cart" element={<StoreCart />} />
        <Route path="checkout" element={<GuestCheckout />} />
      </Route>
    </Route>
  );
}
