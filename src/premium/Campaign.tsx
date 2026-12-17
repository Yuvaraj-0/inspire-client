import { useEffect, useState } from "react";
import { useRotation } from "@/components/storefront/templates/useRotation";
import { Link, useLocation } from "react-router-dom";
import { useData } from "./api";
import type { Campaign } from "./campaignData";
export function Banner({ c, root, now, close }: { c: Campaign; root?: string; now: number; close?: () => void }) {
  const seconds = Math.max(0, Math.ceil((Date.parse(c.end) - now) / 1000));
  const messages = c.heading.split("|");
  const [slide,setSlide] = useState(0);
  const rotating = c.type === "Rotating" && messages.length > 1;
  const rotation = useRotation<HTMLElement>(rotating && !!root, () => setSlide(i => i+1),4.5);
  return (
    <aside ref={rotation.ref} className="px-banner" style={{ background: c.background, color: c.color }}>
      {(c.image || c.mobile) && (
        <picture>
          {c.mobile && <source media="(max-width:640px)" srcSet={c.mobile} />}
          <img alt="" src={c.image || c.mobile} />
        </picture>
      )}
      <div>
        <strong>{c.type === "Rotating" ? messages[slide % messages.length] : c.heading}</strong>{" "}
        {c.description} {c.code && <b> · {c.code}</b>}
        {c.type === "Countdown" && (
          <p>
            Ends in {Math.floor(seconds / 3600)}h {Math.floor(seconds / 60) % 60}m {seconds % 60}s
          </p>
        )}
      </div>
      {c.button && (root ? <Link to={root + c.destination}>{c.button} →</Link> : <span>{c.button}</span>)}
      {rotation.toggle("promotions")}
      {close && c.dismissible && (
        <button aria-label="Dismiss promotion" onClick={close}>
          ✕
        </button>
      )}
    </aside>
  );
}
export function Promotions({ slug }: { slug: string }) {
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
          sessionStorage.getItem(key) ||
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
              sessionStorage.setItem(key, "1");
              tick(Date.now());
            }}
          />
        );
      })}
    </>
  );
}
