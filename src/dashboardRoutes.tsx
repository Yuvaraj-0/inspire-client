import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route } from "react-router-dom";

// Keep the dashboard code out of the initial landing page and shop bundles.
const InstallPage = lazy(() => import("./components/seller/pwa/InstallPage"));
export function sellerInstallRoute() {
  return <Route path="/dashboard/install" element={<Suspense fallback={<p role="status">Opening installer…</p>}><InstallPage/></Suspense>}/>;
}

const Platform = /* @__PURE__ */ lazy(() => import("./platform/Platform"));
const SellerDashboard = lazy(() => import("./pages/SellerDashboard"));
const Overview = lazy(() => import("./pages/SellerDashboard").then(m => ({ default: m.Overview })));
const SellerSettings = lazy(() => import("./pages/SellerDashboard").then(m => ({ default: m.SellerSettings })));
const SellerProducts = lazy(() => import("./pages/SellerProducts"));
const SellerOrders = lazy(() => import("./pages/SellerOrders"));
const SellerWebsite = lazy(() => import("./pages/SellerWebsite"));
const SellerBilling = lazy(() => import("./pages/SellerBilling"));
const Tools = lazy(() => import("./premium/Tools"));
const tools = [
  "reviews", "customers", "payments", "marketing/campaigns", "marketing/coupons",
  "marketing/abandoned-carts", "marketing/email", "marketing/whatsapp", "analytics",
  "ai", "settings/domain", "website/branding",
];

// Both app entry points mount this inside the existing AuthProvider.
export function dashboardRoutes() {
  return sellerRoutes(undefined, <Route path="/super-admin/*" element={<Platform />} />);
}

export function sellerRoutes(mobileChrome?: React.ReactElement, platform?: React.ReactElement) {
  return (
    <Route element={<Suspense fallback={<p role="status">Opening dashboard…</p>}><Outlet /></Suspense>}>
      {platform}
      <Route path="/dashboard" element={<SellerDashboard mobileChrome={mobileChrome} />}>
        <Route index element={<Overview />} />
        <Route path="products" element={<SellerProducts />} />
        <Route path="orders" element={<SellerOrders />} />
        <Route path="website" element={<SellerWebsite />} />
        <Route path="settings" element={<SellerSettings />} />
        <Route path="marketing" element={<Navigate replace to="/dashboard/marketing/campaigns" />} />
        {tools.map(path => <Route key={path} path={path} element={<Tools />} />)}
        <Route path="billing" element={<SellerBilling />} />
      </Route>
    </Route>
  );
}
