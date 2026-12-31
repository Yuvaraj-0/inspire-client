import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { dashboardRoutes, sellerInstallRoute } from "./dashboardRoutes";
import { PlanRefresh } from "@/lib/planRefresh";
import { customHost } from "@/lib/domain";
import SiteRouter from "./pages/storefront/DomainRouter";
import { storeRoutes } from "./pages/storefront/routes";
import SignIn from "./pages/SignInPage";
import SignUp from "./pages/SignUpPage";
import AccountAccess from "./pages/AccountAccess";
import AuthCallback from "./pages/AuthCallback";
import NotFound from "./pages/NotFound";
import "./index.css";
import "./premium/premium.css";

// Tenant pages and custom domains don't need the marketing page or its artwork.
const LandingPage = lazy(() => import("./pages/landing/LandingPage"));

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    {!customHost && <PlanRefresh />}
    <TooltipProvider>
      <SiteRouter>
        <Routes>
          {storeRoutes()}
          {!customHost && sellerInstallRoute()}
          {!customHost && <>
            <Route path="/" element={<Suspense fallback={null}><LandingPage/></Suspense>}/>
            <Route path="/pricing" element={<Suspense fallback={<p role="status">Loading plans…</p>}><LandingPage pricingOnly/></Suspense>}/>
            <Route element={<AuthProvider><Toaster/><Sonner/><Outlet/></AuthProvider>}>
              {dashboardRoutes()}
              <Route path="/signin" element={<SignIn/>}/>
              <Route path="/signup" element={<SignUp/>}/>
              <Route path="/account-access" element={<AccountAccess/>}/>
              <Route path="/auth/callback" element={<AuthCallback/>}/>
            </Route>
          </>}
          <Route path="*" element={<NotFound/>}/>
        </Routes>
      </SiteRouter>
    </TooltipProvider>
  </QueryClientProvider>
);
