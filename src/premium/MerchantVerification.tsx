import { ExternalLink, IdCard, Landmark } from "lucide-react";
import type { Verification } from "./Payments";

const kycLabels = {
  pending: "KYC pending", under_review: "Under review", needs_clarification: "Needs info",
  approved: "Approved", rejected: "Rejected",
};
const bankLabels = {
  not_initiated: "Not started", pending: "Pending", initiated: "In progress", in_progress: "In progress",
  verified: "Verified", failed: "Failed", rejected: "Rejected", needs_clarification: "Needs info",
};

function Actions({ action, guide, help }: { action: string; guide: string; help: string }) {
  // Use the merchant dashboard entry point. The next screen depends on the
  // seller's account, login state and how much onboarding they have completed.
  return <div className="rz-actions">
    <a href="https://dashboard.razorpay.com/" target="_blank" rel="noopener noreferrer">
      {action} <ExternalLink size={14} aria-hidden/>
    </a>
    <a className="rz-text" href={guide} target="_blank" rel="noopener noreferrer">
      {help} <ExternalLink size={13} aria-hidden/>
    </a>
  </div>;
}

export default function MerchantVerification({ verification }: { verification?: Verification }) {
  const { kyc, bank, updatedAt } = verification ?? {};
  const bankIssue = bank === "failed" || bank === "rejected" || bank === "needs_clarification";
  const setup = kyc === "needs_clarification" ? "Provide details on Razorpay" :
    !kyc || kyc === "pending" ? "Complete Razorpay setup" : "Review Razorpay setup";
  return <div className="rz-verification">
    <section aria-label="KYC verification">
      <header>
        <h5><IdCard size={17} aria-hidden/>Business &amp; KYC</h5>
        <span role="status" data-state={kyc}>{kyc ? kycLabels[kyc] : "Check on Razorpay"}</span>
      </header>
      <p>{kyc === "approved" ? "Razorpay approved the KYC submission for this account." :
        kyc === "under_review" ? "Your submission is with Razorpay. Check the dashboard for updates before resubmitting." :
        kyc === "rejected" ? "Review the decision with Razorpay support before applying again." :
        kyc === "needs_clarification" ? "Open the request on Razorpay and provide the missing information." :
        "Open your account setup on Razorpay. Follow any prompts to confirm your business and identity. Existing accounts may already be verified."}</p>
      <Actions action={setup} guide="https://razorpay.com/docs/payments/set-up/" help="KYC guide"/>
    </section>
    <section aria-label="Bank verification">
      <header>
        <h5><Landmark size={17} aria-hidden/>Settlement bank</h5>
        <span role="status" data-state={bank}>{bank ? bankLabels[bank] : "Check on Razorpay"}</span>
      </header>
      <p>{bankIssue ? "Review the request on Razorpay. Correct the bank details or supply proof there if requested." :
        bank === "verified" ? "Razorpay has verified the bank account for settlements." :
        bank && bank !== "not_initiated" ? "Razorpay is checking your bank details. Look for requests for proof in your dashboard." :
        "Add your first bank account during Razorpay setup. If a bank is already linked, check it before making changes."}</p>
      <p>To review or change it, go to <strong>Account &amp; Settings → Bank account details</strong> on Razorpay.</p>
      <Actions action="Manage bank details"
        guide="https://razorpay.com/docs/payments/dashboard/account-settings/bank-account-details/" help="Bank guide"/>
    </section>
    <small>{updatedAt && <>Account status as of <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleString()}</time>. </>}
      Razorpay opens in a new tab. This page checks for updates when you return.</small>
  </div>;
}
