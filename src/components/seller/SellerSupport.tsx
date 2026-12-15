import {Replies} from "@/platform/Notices";
import { useState } from "react";
import { ArrowUpRight, CheckCircle2, LifeBuoy, Mail, MessageCircle, Phone, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { getSellerSupport, sendSellerIssue } from "@/services/api";
import { useSellerData } from "./sellerData";

function SupportChannels({ slug, issue }: { slug: string; issue: string }) {
  const support = useSellerData("support", getSellerSupport);
  if (support.isError)
    return (
      <div className="text-sm" role="alert">
        Couldn’t load contact details.{" "}
        <Button type="button" variant="link" onClick={() => support.refetch()}>
          Retry
        </Button>
      </div>
    );
  if (!support.data || support.isFetching)
    return (
      <p role="status" className="text-sm">
        Checking support options…
      </p>
    );
  const { plan, channels } = support.data;
  const { email, whatsapp, whatsappUsername, phone } = channels;
  const subject = "Website help for /s/" + slug;
  const body = encodeURIComponent(subject + "\n\n" + issue.trim());
  const links = [
    {
      label: "Email support",
      detail: email,
      icon: Mail,
      href: email && "mailto:" + email + "?subject=" + encodeURIComponent(subject) + "&body=" + body,
    },
    {
      label: "WhatsApp support",
      detail: whatsappUsername ? "@" + whatsappUsername : whatsapp && "+" + whatsapp,
      icon: MessageCircle,
      href: whatsapp && "https://wa.me/" + whatsapp + "?text=" + body,
    },
    { label: "Direct phone call", detail: phone && "+" + phone, icon: Phone, href: phone && "tel:+" + phone },
  ];
  const available = links.filter((link) => link.href !== undefined);
  return (
    <section className="space-y-2">
      <h3 className="flex flex-wrap items-center justify-between gap-1 text-sm font-semibold">
        Contact the developer
        <span className="whitespace-nowrap rounded-full bg-violet-100 px-2.5 py-1 text-xs capitalize text-violet-800">
          {plan} plan
        </span>
      </h3>
      <div className="divide-y rounded-xl border">
        {available.map(({ label, detail, icon: Icon, href }) => {
          const content = (
            <>
              <Icon size={17} className="shrink-0" aria-hidden />
              <span className="min-w-0 break-words">
                {label}
                {detail && <span className="mt-0.5 block text-xs font-normal text-slate-600">{detail}</span>}
              </span>
            </>
          );
          const row = "flex items-center gap-2 px-3 py-3 text-sm font-medium";
          return href ? (
            <a
              key={label}
              className={row + " text-indigo-700 hover:bg-indigo-50"}
              aria-label={label}
              href={href}
              target={href.startsWith("https:") ? "_blank" : undefined}
              rel="noopener noreferrer"
            >
              {content}
              <ArrowUpRight size={16} className="ml-auto shrink-0" aria-hidden />
            </a>
          ) : (
            <div key={label} className={row + " flex-wrap text-slate-500"}>
              {content}
              <span className="ml-auto text-xs">Not configured</span>
            </div>
          );
        })}
      </div>
      {available.some((link) => !link.href) && (
        <p className="text-xs leading-5 text-slate-600">
          Use the support inbox above while contact details are being set up.
        </p>
      )}
    </section>
  );
}

export default function SellerSupport({ slug }: { slug: string }) {
  const [issue, setIssue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  async function send() {
    if (pending || !issue.trim()) return;
    setPending(true);
    setError("");
    try {
      await sendSellerIssue(issue.trim());
      setSent(true);
      setIssue("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t send this issue. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) setSent(false);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" aria-label="Support" variant="outline" title="Support">
          <LifeBuoy />
          <span>Support</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sd-dialog max-h-[90dvh] w-[calc(100%-1.5rem)] gap-5 overflow-y-auto rounded-2xl bg-white p-4 text-slate-900 sm:rounded-2xl sm:p-6">
        <div className="space-y-2">
          <DialogTitle className="flex items-center gap-2 pr-5 text-xl">
            <LifeBuoy className="text-indigo-600" />
            Website support
          </DialogTitle>
          <DialogDescription className="break-words text-slate-600">
            Report an issue with /s/{slug}. Include the page and what you were trying to do.
          </DialogDescription>
        </div>
        {sent ? (
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <CheckCircle2 size={20} />
            Report sent to the support inbox.
          </p>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label className="block text-sm font-semibold" htmlFor="support-issue">
              What went wrong?
            </label>
            <Textarea
              id="support-issue"
              value={issue}
              className="min-h-24 rounded-xl"
              maxLength={1500}
              required
              disabled={pending}
              placeholder="For example, my banner disappears on mobile."
              onChange={(e) => setIssue(e.target.value)}
            />
            <p className="text-xs leading-5 text-slate-600">
              Leave out passwords, payment details and customer information.
            </p>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            <Button
              className="w-full rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
              disabled={pending || !issue.trim()}
              type="submit"
            >
              <Send />
              {pending ? "Sending…" : "Send to support inbox"}
            </Button>
          </form>
        )}
        <Replies/><SupportChannels slug={slug} issue={issue} />
      </DialogContent>
    </Dialog>
  );
}
