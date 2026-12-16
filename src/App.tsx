import {MappedDomain} from "@/premium/Identity";
import {Wishlist} from "./premium/Wishlist";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SiteRouter, { ContinueCheckout, PlatformSignIn } from "./pages/storefront/DomainRouter";
import { customHost } from "@/lib/domain";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/context/CartContext";
import { usePlanRefresh } from "@/lib/planRefresh";
import { AuthProvider } from "@/context/AuthContext";
import Storefront, { Catalog, AllProducts, StoreDetails } from "./pages/storefront/Storefront";
import StorefrontProduct from "./pages/storefront/ProductPage";
import { StoreCart } from "./pages/storefront/CartCheckout";
import { lazy, Suspense } from "react";
import GuestCheckout from "./pages/storefront/GuestCheckout";
import Index from "./pages/Index.tsx";
import ProductDetail from "./pages/ProductDetail.tsx";
import CartPage from "./pages/CartPage.tsx";
import SellerWebsitePage from "./pages/SellerWebsite";
import SellerProducts from "./pages/SellerProducts";
import SellerBilling from "./pages/SellerBilling";
import SellerOrders from "./pages/SellerOrders";
import SellerDashboard, { Overview, SellerSettings } from "./pages/SellerDashboard";
import SignInPage from "./pages/SignInPage.tsx";
import SignUpPage from "./pages/SignUpPage.tsx";
import NotFound from "./pages/NotFound.tsx";
import CheckoutPage from "./pages/CheckoutPage.tsx";
import OrderSuccessPage from "./pages/OrderSuccessPage.tsx";
import ShopPage from "./pages/ShopPage.tsx";
import ProfilePage from "./pages/ProfilePage.tsx";
import AuthCallback from "./pages/AuthCallback";
import ComingSoonPage from "./pages/ComingSoonPage.tsx";
import AdminLayout from "./components/admin/AdminLayout.tsx";
import AdminGuard from "./components/admin/AdminGuard.tsx";
import DashboardPage from "./pages/admin/DashboardPage.tsx";
import ProductsPage from "./pages/admin/ProductsPage.tsx";
import OrdersPage from "./pages/admin/OrdersPage.tsx";
import CategoriesPage from "./pages/admin/CategoriesPage.tsx";
import AnalyticsPage from "./pages/admin/AnalyticsPage.tsx";

import "./premium/premium.css";
const AccountAccess=lazy(()=>import("./pages/AccountAccess"));
const Platform=lazy(()=>import("./platform/Platform"));
const Tools=lazy(()=>import("./premium/Tools"));
const CustomerAccount = lazy(() => import("./pages/storefront/account/Account"));

function PlanRefresh() {
  usePlanRefresh();
  return null;
}
const queryClient = new QueryClient();


const App = () => (
  <QueryClientProvider client={queryClient}>
    <PlanRefresh />
    <TooltipProvider>
      {/* Keep URL-controlled inputs synchronous on v7 and preserve the v6 preview's default. */}
      <SiteRouter>
        <Routes>
          <Route path="/domain/:host" element={<MappedDomain/>}/>
          <Route path="/s/:slug" element={<AuthProvider><Sonner/><Storefront /></AuthProvider>}>
            <Route path="account/wishlist" element={<Wishlist/>}/>
            {customHost ? <Route path="signin" element={<PlatformSignIn/>}/> : <Route path="continue-checkout" element={<ContinueCheckout/>}/>}
            <Route path="account/*" element={customHost ? <PlatformSignIn/> : <Suspense fallback={<p role="status">Loading account…</p>}><CustomerAccount/></Suspense>}/>
            <Route index element={<Catalog />} />
            <Route path="products" element={<AllProducts />} />
            <Route path="about" element={<StoreDetails />} />
            <Route path="contact" element={<StoreDetails />} />
            <Route element={<div className="sf-detail space-y-6"><Outlet /></div>}>
              <Route path="products/:id" element={<StorefrontProduct />} />
              <Route path="cart" element={<StoreCart />} />
              <Route path="checkout" element={<GuestCheckout />} />
            </Route>
          </Route>
          <Route element={<AuthProvider><Toaster /><Sonner /><Outlet /></AuthProvider>}>
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/account-access" element={<Suspense fallback={<p>Loading…</p>}><AccountAccess/></Suspense>} />
              <Route path="/super-admin/*" element={<Suspense fallback={<p role="status">Opening platform…</p>}><Platform/></Suspense>} />
              <Route path="/signin" element={<SignInPage />} />
              <Route path="/signup" element={<SignUpPage />} />
            <Route element={<CartProvider><Outlet /></CartProvider>}>
              <Route path="/" element={<Index />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/dashboard" element={<SellerDashboard />}>
                <Route index element={<Overview />} />
                <Route path="products" element={<SellerProducts />} />
                <Route path="orders" element={<SellerOrders />} />
                <Route path="website" element={<SellerWebsitePage />} />
                <Route path="settings" element={<SellerSettings />} />
                <Route path="marketing" element={<Navigate replace to="/dashboard/marketing/campaigns"/>}/>
                {["reviews","customers","payments","marketing/campaigns","marketing/coupons","marketing/abandoned-carts","marketing/email","marketing/whatsapp","analytics","ai","settings/domain","website/branding"].map(path=><Route key={path} path={path} element={<Suspense fallback={<p>Opening tools…</p>}><Tools/></Suspense>}/>)}
                <Route path="billing" element={<SellerBilling />} />
              </Route>

              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <AdminLayout />
                  </AdminGuard>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="products" element={<ProductsPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="analytics" element={<AnalyticsPage />} />
              </Route>

              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/order-success" element={<OrderSuccessPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/coming-soon" element={<ComingSoonPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Route>
        </Routes>
      </SiteRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
