import PageGuide from "@/components/seller/guide/PageGuide";
import { lazy } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Crown } from "lucide-react";
import { getBilling } from "@/services/api";
import { useSellerData } from "@/components/seller/sellerData";
import { PageTitle } from "@/components/seller/DashboardUI";
import { PaymentExamples } from "@/components/seller/guide/Guide";
import Moderate from "./Reviews";
import CampaignEditor, { DesignShelf } from "./CampaignEditor";
import Coupons from "./Coupons";
import Payments, { PausedRazorpay } from "./Payments";
import Customers from "./Customers";
import { Domain, Branding, PausedDomain } from "./Identity";
import { Recovery } from "./Recovery";
import { Broadcasts } from "./Broadcasts";
import Studio from "./Studio";
const Analytics = lazy(() => import("./Analytics"));
const pages = {
  reviews: ["Reviews", "Publish verified feedback and respond to your customers.", Moderate],
  "marketing/campaigns": ["Campaigns", "Schedule storefront promotions and announcements.", CampaignEditor],
  "marketing/coupons": ["Coupons", "Set discount rules for your catalog.", Coupons],
  "marketing/abandoned-carts": [
    "Abandoned carts",
    "Set up reminders for customers who save a cart.",
    Recovery,
  ],
  "marketing/email": [
    "Bulk email",
    "Send offers to your email subscribers.",
    () => <Broadcasts channel="email" />,
  ],
  "marketing/whatsapp": [
    "Bulk WhatsApp",
    "Reach customers who opted in through WhatsApp.",
    () => <Broadcasts channel="whatsapp" />,
  ],
  customers: ["Customers", "Explore purchase history and customer segments.", Customers],
  payments: ["Payments", "Choose how your customers can pay at checkout.", Payments],
  analytics: ["Analytics", "Track sales, orders and product performance.", Analytics],
  ai: ["AI Studio", "Prepare product copy and campaigns in English or Tamil.", Studio],
  "settings/domain": ["Custom domain", "Verify ownership and manage your storefront address.", Domain],
  "website/branding": ["Branding", "Personalize the store identity, favicon and footer.", Branding],
} as const;
export default function Tools() {
  const q = useSellerData("billing", getBilling);
  const path = useLocation()
    .pathname.toLowerCase()
    .replace(/^\/dashboard\//, "")
    .replace(/\/$/, "") as keyof typeof pages;
  const [title, subtitle, Page] = pages[path];
  return (
    <section>
      {path === "payments" && q.data && <PageGuide key={path + q.data.features.premiumTools} name={q.data.features.premiumTools ? path : "locked"}/>}
      <PageTitle title={title} subtitle={subtitle}>
        <span className="px-badge">
          <Crown size={15} /> Premium
        </span>
      </PageTitle>
      <div className="px-tools">
        {path.startsWith("marketing/") && (
          <nav className="px-row cm-marketing" aria-label="Marketing">
            {Object.entries(pages)
              .filter(([key]) => key.startsWith("marketing/"))
              .map(([k, [name]]) => (
                <NavLink key={k} to={"/dashboard/" + k}>
                  {name}
                </NavLink>
              ))}
          </nav>
        )}
        {q.isError ? (
          <button onClick={() => q.refetch()}>Retry loading permissions</button>
        ) : !q.data ? (
          <div className="px-box motion-safe:animate-pulse">Checking access…</div>
        ) : q.data.features.premiumTools ? (
          <Page key={path} />
        ) : (
          <>
            {path === "marketing/campaigns" && <DesignShelf />}
            <section className="px-box px-locked">
              <Crown size={36} />
              <h3>Unlock {title} with Premium</h3>
              {path === "settings/domain" && <PausedDomain />}
              {path === "payments" && <PausedRazorpay />}
              {path === "payments" ? <>
                <p>Premium lets you connect your own Razorpay merchant account for customer payments.</p>
                <ol className="list-decimal space-y-1 pl-5 text-left">
                  <li>{q.data.developmentSwitching && q.data.status === "development" ?
                    "Open Billing and select Try Premium for free." : "Activate a plan with Premium tools in Billing."}</li>
                  <li>Choose Set up payments. Automatic activation is optional.</li>
                  <li>Sign in or register and complete KYC on Razorpay. Wait for Active, then check the merchant ID, mode and checkout status.</li>
                  <li>Check the payment method at checkout and verify the order in Transactions.</li>
                </ol>
                <p>Cash on delivery remains available on your current plan.</p>
                <div><PaymentExamples/></div>
              </> : <p>{subtitle}</p>}
              <div>
                <Link className="primary" to="/dashboard/billing">
                  View plans
                </Link>
              </div>
            </section>
          </>
        )}
      </div>
    </section>
  );
}
