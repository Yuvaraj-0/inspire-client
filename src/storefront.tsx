import { createRoot } from "react-dom/client";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Outlet, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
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

// A shared host accepts exact seller links. It never lists stores or picks a default tenant.
export function OpenStore() {
  const navigate = useNavigate();
  const [invalid, setInvalid] = useState(false);
  return <main className="min-h-[100svh] grid place-items-center bg-[#f4f4ef] text-[#212e29] p-5">
    <section className="w-full max-w-md">
      <div className="flex gap-2.5 items-center font-bold tracking-tight text-xl">
        <img src="/techvstore.svg" width="36" height="36" alt="" />TechVStore
      </div>
      <p className="mt-4 mb-10 text-[#53655c]">Shop independent stores and track your orders, or set up a storefront to sell your own products.</p>
      <h1 className="font-heading text-4xl tracking-tight font-bold">Open a store</h1>
      <p className="mt-3 mb-7 text-[#53655c]">Enter the store code from the link your seller shared with you.</p>
      <form onSubmit={event => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get("code")).trim().toLowerCase();
        if (!/^[a-z0-9-]{3,30}$/.test(code)) return setInvalid(true);
        navigate("/s/" + code);
      }}>
        <label htmlFor="store-code" className="font-medium text-sm">Store code</label>
        <div className="flex mt-2 rounded-xl items-center border border-[#ccd3cb] bg-white pl-4 pr-2 focus-within:ring-2 ring-[#44735e]">
          <span aria-hidden="true" className="text-gray-500">/s/</span>
          <input className="flex-1 min-w-0 py-4 outline-none" id="store-code" name="code" placeholder="store-name"
            required maxLength={30} autoCapitalize="none" spellCheck={false} onChange={() => setInvalid(false)}/>
          <button aria-label="Open store" className="p-3 bg-[#214736] hover:bg-[#152e22] rounded-lg text-white"><ArrowRight size={18}/></button>
        </div>
        {invalid && <p role="alert" className="text-red-800 mt-2">Use 3–30 letters, numbers or hyphens.</p>}
      </form>
      <nav aria-label="Seller access" className="mt-8 flex flex-wrap items-center gap-5 border-t border-[#d9dfd9] pt-5 text-sm font-medium text-[#214736]">
        <a className="hover:underline" href="https://techvstore-dashboard.vercel.app/signin">Seller sign in</a>
        <a className="inline-flex items-center gap-1 hover:underline" href="https://techvstore-dashboard.vercel.app/signup">Create a store <ArrowRight size={15}/></a>
      </nav>
      <footer className="mt-8 text-sm text-[#53655c]">
        <a className="underline underline-offset-4" href="/privacy">Privacy policy</a>
      </footer>
    </section>
  </main>;
}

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
            <Route path="/" element={<OpenStore/>}/>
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
