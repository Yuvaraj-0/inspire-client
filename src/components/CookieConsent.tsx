import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cookie, X } from "lucide-react";
import {
  CookiePreferences, clearOptionalStorage, readChoice, saveChoice, useCookiePreferences, type CookieChoice,
} from "@/context/cookiePreferences";
import { Button } from "@/components/ui/button";

export function CookieSettings() {
  const { openSettings } = useCookiePreferences();
  return (
    <button type="button" className="underline underline-offset-4" onClick={e => openSettings(e.currentTarget)}>
      Cookie settings
    </button>
  );
}

export default function CookieConsent({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState(readChoice);
  const [trigger, openSettings] = useState<HTMLButtonElement | null>(null);
  const banner = useRef<HTMLElement>(null);
  const inMemory = useRef(false);
  const optional = choice === "accepted";

  useEffect(() => {
    if (!optional) clearOptionalStorage();
  }, [optional]);

  useEffect(() => {
    // Refresh a choice made in another tab or restored from the back/forward cache.
    const sync = () => {
      if (!inMemory.current) setChoice(readChoice());
    };
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  useEffect(() => {
    if (trigger) banner.current?.focus({ preventScroll: true });
  }, [trigger]);

  function close() {
    trigger?.focus({ preventScroll: true });
    openSettings(null);
  }

  function choose(value: CookieChoice) {
    saveChoice(value);
    inMemory.current = readChoice() !== value;
    setChoice(value);
    close();
  }

  const action = "h-11 flex-1 rounded-full bg-[#057656] px-5 font-semibold text-white hover:bg-[#04573f] focus-visible:ring-[#057656]";
  return (
    <CookiePreferences.Provider value={{ optional, openSettings }}>
      {(!choice || trigger) && (
        <section
          ref={banner}
          tabIndex={-1}
          aria-labelledby="cookie-title"
          aria-describedby="cookie-description"
          onKeyDown={e => { if (choice && e.key === "Escape") close(); }}
          className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 mx-auto flex max-h-[85dvh] max-w-[850px] flex-col gap-4 overflow-y-auto rounded-2xl border border-[#c9dfd5] bg-white p-4 font-body text-[#102b26] shadow-[0_8px_44px_#102b2626] sm:inset-x-6 sm:bottom-6 sm:p-5 md:flex-row md:items-center md:gap-6 print:hidden"
        >
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
            <span className="grid size-8 place-items-center rounded-full bg-[#e6f7ef] text-[#057656] sm:row-span-2 sm:size-11 sm:self-start">
              <Cookie size={21} aria-hidden="true" />
            </span>
            <h2 id="cookie-title" className="pr-6 font-body text-base font-semibold leading-5">
              Cookie preferences
            </h2>
            <p id="cookie-description" className="col-span-2 text-sm leading-5 text-[#425c55] sm:col-span-1">
              Essential cookies and storage keep you signed in and save your cart. Can we also remember recently viewed products and offers you dismiss?
              {choice && <strong className="block mt-1">Optional storage is {optional ? "on" : "off"}.</strong>}
            </p>
          </div>
          <div className="flex shrink-0 gap-3 md:min-w-56">
            <Button className={action} type="button" onClick={() => choose("rejected")}>Reject</Button>
            <Button className={action} type="button" onClick={() => choose("accepted")}>Accept</Button>
          </div>
          {choice && (
            <button type="button" aria-label="Close cookie settings" onClick={close}
              className="absolute right-1 top-1 grid size-9 place-items-center rounded-full hover:bg-[#e6f7ef]">
              <X size={18} />
            </button>
          )}
        </section>
      )}
      {children}
    </CookiePreferences.Provider>
  );
}
