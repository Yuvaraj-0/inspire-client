import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Outlet, Route, Routes, useSearchParams } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { authDestination } from "@/lib/authDestination";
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

export function CustomerAccess({ register = false }: { register?: boolean }) {
  const [query] = useSearchParams();
  if (!authDestination(query.get("returnTo")).startsWith("/s/")) return <Navigate to="/" replace/>;
  return register ? <SignUp/> : <SignIn/>;
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <TooltipProvider>
      <SiteRouter>
        <Routes>
          {storeRoutes()}
          {!customHost && <>
            <Route path="/" element={<Suspense fallback={null}><LandingPage/></Suspense>}/>
            <Route element={<AuthProvider><Toaster/><Sonner/><Outlet/></AuthProvider>}>
              <Route path="/signin" element={<CustomerAccess/>}/>
              <Route path="/signup" element={<CustomerAccess register/>}/>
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
