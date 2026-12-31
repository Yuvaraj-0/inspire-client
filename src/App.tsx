import {MappedDomain} from "@/premium/Identity";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { storeRoutes } from "./pages/storefront/routes";
import SiteRouter from "./pages/storefront/DomainRouter";
import { Outlet, Route, Routes } from "react-router-dom";
import { dashboardRoutes, sellerInstallRoute } from "./dashboardRoutes";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/context/CartContext";
import { PlanRefresh } from "@/lib/planRefresh";
import { AuthProvider } from "@/context/AuthContext";
import { lazy, Suspense } from "react";
import Index from "./pages/Index.tsx";
import ProductDetail from "./pages/ProductDetail.tsx";
import CartPage from "./pages/CartPage.tsx";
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

const queryClient = new QueryClient();


const App = () => (
  <QueryClientProvider client={queryClient}>
    <PlanRefresh />
    <TooltipProvider>
      {/* Keep URL-controlled inputs synchronous on v7 and preserve the v6 preview's default. */}
      <SiteRouter>
        <Routes>
          <Route path="/domain/:host" element={<MappedDomain/>}/>
          {storeRoutes()}
          {sellerInstallRoute()}
          <Route element={<AuthProvider><Toaster /><Sonner /><Outlet /></AuthProvider>}>
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/account-access" element={<Suspense fallback={<p>Loading…</p>}><AccountAccess/></Suspense>} />
              {dashboardRoutes()}
              <Route path="/signin" element={<SignInPage />} />
              <Route path="/signup" element={<SignUpPage />} />
            <Route element={<CartProvider><Outlet /></CartProvider>}>
              <Route path="/" element={<Index />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/shop" element={<ShopPage />} />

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
