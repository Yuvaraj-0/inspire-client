import { Link } from "react-router-dom";
import { CircleHelp, FlaskConical, Headphones, LayoutTemplate, MessageCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PlanMark, UsageBar } from "@/components/seller/DashboardUI";
import type { BillingState, PlanOption } from "@/services/api";
import { templateCount, supportLevel } from "./planFeatures";

type Props = { state: BillingState; development: boolean };

export function PlanUsageSummary({ state, development, current }: Props & { current: PlanOption }) {
  const { productCount, limit, features, status, currentPeriodEnd } = state;
  const left = limit === null ? null : Math.max(0, limit - productCount);
  const templates = templateCount(current);
  return (
    <section className="bp-overview sd-panel" aria-label="Current subscription">
      <div className="bp-stats">
        <div className="bp-identity">
          <PlanMark basic={current.id !== "free"} />
          <div>
            <span className="bp-label">Current subscription</span>
            <h3>{current.name} plan</h3>
          </div>
        </div>
        <div className="bp-quota">
          <div>
            <strong>
              {productCount} {limit === null ? "listed · Unlimited products" : `of ${limit} products`}
            </strong>
            {left !== null && <span>{left} available</span>}
          </div>
          {limit !== null && <div
            role="progressbar"
            aria-label="Product usage"
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-valuenow={Math.min(productCount, limit)}
            aria-valuetext={productCount + " of " + limit + " products"}
          >
            <UsageBar count={productCount} limit={limit} />
          </div>}
          {left === 0 && <span>Limit reached. Your existing products stay saved.</span>}
        </div>
        <div className="bp-stats-extra">
          <span>
            <LayoutTemplate aria-hidden size={16} />
            {templates} {templates === 1 ? "template" : "templates"}
          </span>
          <span>
            <Headphones aria-hidden size={16} />
            {supportLevel(current)} support
          </span>
        </div>
      </div>
      {state.status === "manual" ? (
        <div className="bp-mode bp-live">
          <span>Plan managed by the platform. Contact support to change it.</span>
          {state.automaticStatus === "active" && state.automaticPlan && (
            <span>Your {state.automaticPlan} subscription continues to renew through Razorpay.</span>
          )}
        </div>
      ) : development ? (
        <div className="bp-mode">
          <FlaskConical size={16} aria-hidden />
          <span>Development mode · All plans free to try</span>
        </div>
      ) : (
        <div className="bp-mode bp-live">
          <span>
            Subscription status <strong className="capitalize">{status}</strong>
          </span>
          {status === "active" && state.subscriptionPrice !== undefined &&
            <span>Renewal ₹{state.subscriptionPrice.toLocaleString("en-IN")}/month</span>}
          {currentPeriodEnd && <span>Period ends {new Date(currentPeriodEnd).toLocaleDateString("en-IN")}</span>}
        </div>
      )}
      {features.whatsappOrdering && !state.whatsappConfigured && (
        <Link className="sd-link bp-settings" to="/dashboard/settings">
          <MessageCircle size={17} aria-hidden />
          Add a WhatsApp number in store settings
        </Link>
      )}
    </section>
  );
}

export function BillingFAQ({ state, development }: Props) {
  const plan = (id: string) => state.plans.find((option) => option.id === id)!;
  const questions = [
    [
      "Can I change plans anytime?",
      state.status === "manual" ? "Contact support to change your platform-managed plan." : development
        ? "Switch between listed plans here at no cost."
        : "Wait for your current subscription to finish before starting another.",
    ],
    [
      "What happens when I downgrade?",
      "Your settings stay saved. Your new plan determines product limits, available tools and templates.",
    ],
    [
      "What happens to existing products?",
      `Products stay saved. On ${plan("free").name}, add more when you have fewer than ${plan("free").productLimit}.`,
    ],
    [
      "Which templates can I use?",
      `${plan("free").name} includes Orbit. ${plan("basic").name} offers ${templateCount(plan("basic"))} designs. ${plan("premium").name} includes all ${templateCount(plan("premium"))}. Switch designs in Website.`,
    ],
    [
      "How do WhatsApp orders work?",
      "On any plan, add your WhatsApp number in Settings. Buyers place a cash-on-delivery order, then choose whether to send you its details in WhatsApp.",
    ],
    [
      "How do online payments work?",
      development
        ? "Enable online payments in Payments to simulate checkout on Premium. No money changes hands."
        : "Premium supports test checkout with a configured merchant account. Live payments are disabled.",
    ],
    [
      "How can I contact developer support?",
      "Open Support for the inbox or email. Basic adds WhatsApp and Premium adds calls.",
    ],
    [
      "What happens when my subscription expires?",
      "Your store returns to Free. Your products and paid settings stay saved.",
    ],
  ];
  return (
    <section className="bp-faq sd-panel">
      <h3>
        <CircleHelp aria-hidden size={21} />
        Plan questions
      </h3>
      <Accordion type="single" collapsible>
        {questions.map(([title, answer]) => (
          <AccordionItem value={title} key={title}>
            <AccordionTrigger>{title}</AccordionTrigger>
            <AccordionContent>{answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
