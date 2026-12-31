import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import { AuthProvider } from "@/context/AuthContext";
import { sellerRoutes } from "@/dashboardRoutes";
import SignInPage from "@/pages/SignInPage";
import SignUpPage from "@/pages/SignUpPage";
import AccountAccess from "@/pages/AccountAccess";
import { PlanRefresh } from "@/lib/planRefresh";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { startNative } from "./native";
import { SellerChrome } from "./SellerChrome";
import "@/index.css";
import "./mobile.css";

const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
if (location.pathname === "/" || location.pathname === "/index.html")
  history.replaceState(null, "", "/dashboard");
startNative(cache);

function SellerApp() {
  const navigate = useNavigate();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const home = () => navigate("/dashboard", {replace:true});
    window.addEventListener("seller-home", home);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("seller-home", home);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [navigate]);
  return <>
    {!online && <p className="phone-offline" role="status"><WifiOff size={16}/>Offline · Alerts resume when you reconnect</p>}
    <AuthProvider>
      <PlanRefresh />
      <Routes>
        <Route path="/signin" element={<SignInPage/>}/>
        <Route path="/signup" element={<SignUpPage/>}/>
        <Route path="/account-access" element={<AccountAccess/>}/>
        {sellerRoutes(<SellerChrome />)}
        <Route path="*" element={<Navigate replace to="/dashboard" />}/>
      </Routes>
    </AuthProvider>
    <Toaster /><Sonner />
  </>;
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={cache}>
    <TooltipProvider><BrowserRouter><SellerApp /></BrowserRouter></TooltipProvider>
  </QueryClientProvider>
);
