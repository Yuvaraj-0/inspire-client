import { useEffect, useState } from "react";
import { useRotation } from "@/components/storefront/templates/useRotation";
import { useCookiePreferences } from "@/context/cookiePreferences";
import { Link, useLocation } from "react-router-dom";
import { useData } from "./api";
import { ArrowRight, Check, Copy, X } from "lucide-react";
import { CampaignArt } from "./CampaignArt";
import "./banner.css";
import type { Campaign } from "./campaignData";

function CopyCode({ code }: { code: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 2500);
    return () => clearTimeout(timer);
  }, [feedback]);
  return (
    <button
      type="button"
      className="cm-code"
      aria-label={"Copy coupon " + code}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setFeedback("Copied");
        } catch {
          setFeedback("Copy manually");
        }
      }}
    >
      {feedback === "Copied" ? <Check size={14} /> : <Copy size={14} />}
      <span>{code}</span>
      <span role="status">{feedback}</span>
    </button>
  );
}

export function Banner({
  c,
  root,
  now,
  close,
}: {
  c: Campaign;
  root?: string;
  now: number;
  close?: () => void;
}) {
  const seconds = Math.max(0, Math.ceil((Date.parse(c.end) - now) / 1000));
  const messages = c.heading
    .split("|")
    .map((m) => m.trim())
    .filter(Boolean);
  const [slide, setSlide] = useState(0);
  const rotating = c.type === "Rotating" && messages.length > 1;
  const rotation = useRotation<HTMLElement>(rotating, () => setSlide((i) => i + 1), 4.5);
  const compact = c.type === "Announcement" || c.type === "Rotating";
  const image = c.image || c.mobile;
  const countdown = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return (
    <aside
      ref={rotation.ref}
      aria-label="Store promotion"
      className="px-banner"
      style={{ backgroundColor: c.background, color: c.color }}
      data-format={compact ? "strip" : "feature"}
    >
      <div className="cm-layout">
        {image ? (
          <picture>
            {c.mobile && <source media="(max-width:640px)" srcSet={c.mobile} />}
            <img alt="" src={image} />
          </picture>
        ) : (
          !compact && <CampaignArt type={c.type} />
        )}
        <div className="cm-copy">
          <strong>{rotating ? messages[slide % messages.length] : c.heading}</strong>
          {c.description && <span>{c.description}</span>}
        </div>
        <div className="cm-links">
          {c.type === "Countdown" && (
            <div className="cm-time" role="timer" aria-label="Time remaining">
              {countdown.map((n, i) => (
                <span key={i}>
                  {String(n).padStart(2, "0")}
                  <small>{["hr", "min", "sec"][i]}</small>
                </span>
              ))}
            </div>
          )}
          {c.code && (root ? <CopyCode code={c.code} /> : <span className="cm-code">{c.code}</span>)}
          {c.button &&
            (root ? (
              <Link
                className="cm-go"
                style={{ color: c.background, background: c.color }}
                to={root + c.destination}
              >
                {c.button}
                <ArrowRight size={15} />
              </Link>
            ) : (
              <span className="cm-go" style={{ color: c.background, background: c.color }}>
                {c.button}
                <ArrowRight size={15} />
              </span>
            ))}
          {rotation.toggle("promotions")}
        </div>
      </div>
      {close && c.dismissible && (
        <button type="button" className="cm-dismiss" aria-label="Dismiss promotion" onClick={close}>
          <X size={16} />
        </button>
      )}
    </aside>
  );
}
function hiddenOffer(key: string) {
  try { return sessionStorage.getItem(key) === "1"; }
  catch { return false; }
}

export function Promotions({ slug }: { slug: string }) {
  const { optional } = useCookiePreferences();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const { pathname } = useLocation();
  const root = "/s/" + slug;
  const q = useData<{ rows: Campaign[]; now: string; next?: string }>("/campaigns", slug);
  const [time, tick] = useState(Date.now());
  const { refetch, data, dataUpdatedAt } = q;
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const start = data?.next;
    if (!start) return;
    const timer = setTimeout(
      () => void refetch(),
      Math.min(2147483647, Math.max(100, Date.parse(start) - Date.parse(data.now))),
    );
    return () => clearTimeout(timer);
  }, [data, refetch, dataUpdatedAt]);
  if (!data) return null;
  const now = Date.parse(data.now) + Math.max(0, time - dataUpdatedAt);
  return (
    <>
      {data.rows.map((c) => {
        const key = "hide:" + slug + ":" + c._id + c.updatedAt;
        if (
          Date.parse(c.end) <= now ||
          dismissed.includes(key) || (optional && hiddenOffer(key)) ||
          (c.type === "Homepage" && pathname !== root)
        )
          return null;
        return (
          <Banner
            key={key}
            c={c}
            now={now}
            root={root}
            close={() => {
              setDismissed(previous => [...previous, key]);
              if (optional) {
                try { sessionStorage.setItem(key, "1"); }
                catch { /* The offer still closes for this visit. */ }
              }
            }}
          />
        );
      })}
    </>
  );
}
