import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Compass, LocateFixed, X } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { storeUrl } from "@/lib/domain";
import type { StoreSettings } from "@/services/api";
import GuideChat from "./Chat";
import { tours, type TourName, type Stop } from "./walkthroughs";
import "./walkthrough.css";

export interface GuideHandle { active: boolean; customize: () => void; design: () => void; dismiss: () => void }
interface Props {
  name: TourName;
  embedded?: boolean;
  continueEditor?: boolean;
  visit?: (step: Stop) => void;
}
type StopIndex = number | null;
// Remember dismissed tips for this tab without adding analytics or browser storage.
const minimized = new Set<string>();

// Scope to the current editor, including a product opened on top of a website draft.
function find(root: HTMLElement, selector: string) {
  if (selector === ".sd-share") return root.closest(".sd-work")?.querySelector<HTMLElement>(selector);
  return root.querySelector<HTMLElement>(selector);
}
function reveal(el: HTMLElement, bar: HTMLElement) {
  for (let p: HTMLElement | null = el; p; p = p.parentElement) {
    if (p instanceof HTMLDetailsElement) p.open = true;
  }
  const modal = bar.closest<HTMLElement>('[role="dialog"]');
  const top = (modal?.getBoundingClientRect().top ?? 0) +
    (getComputedStyle(bar).position === "sticky" ? bar.offsetHeight + 28 : 14);
  const delta = el.getBoundingClientRect().top - top;
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  // The dashboard's share controls are above the guide.
  if (bar.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) {
    el.scrollIntoView({ block: "center", behavior });
  } else if (modal) modal.scrollBy({ top: delta, behavior });
  else window.scrollBy({ top: delta, behavior });
}

const PageGuide = forwardRef<GuideHandle, Props>(function PageGuide({ name, visit, embedded, continueEditor }, ref) {
  const { user } = useAuth();
  const store = useOutletContext<{store?: StoreSettings} | null>()?.store;
  const tour = tours[name];
  const bar = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState<StopIndex>(continueEditor && name === "editor" ? 0 : null);
  const [available, setAvailable] = useState<number[]>([]);
  const [repeat, setRepeat] = useState(0);
  const storage = user?.id + ":" + name;
  const [compact, setCompact] = useState(() => minimized.has(storage));
  const step = index === null ? undefined : tour.steps[index];
  const position = index === null ? -1 : available.indexOf(index);
  const nextAvailable = position < 0 && index !== null ? available.find(n => n > index) ?? available[0] ?? null : null;
  const active = !!step;
  const go = useCallback((next: number) => {
    if (!tour.steps[next]) return;
    visit?.(tour.steps[next]);
    setIndex(next);
    setRepeat(v => v + 1);
  }, [tour, visit]);
  const design = () => go(tour.steps.findIndex(([target]) => target === '[data-editor="style"]'));
  const finish = useCallback(() => {
    setIndex(null);
    setCompact(true);
    minimized.add(storage);
    // Preserve the seller's place when the sticky coach closes.
    requestAnimationFrame(() => {
      const trigger = bar.current?.querySelector<HTMLButtonElement>(".swalk-start");
      if (trigger && trigger.getBoundingClientRect().top >= 0) trigger.focus({ preventScroll: true });
    });
  }, [storage]);

  useImperativeHandle(ref, () => ({
    active, design, dismiss: finish,
    customize() {
      // Choosing Customize continues a tour, but never starts one without a request.
      if (active) design();
      else setCompact(false);
    },
  }));
  useLayoutEffect(() => {
    const root = bar.current?.closest<HTMLElement>('[role="dialog"], main');
    if (!root) return;
    const scan = () => {
      const next = tour.steps.flatMap(([selector], i) => find(root, selector) ? [i] : []);
      setAvailable(old => old.length === next.length && old.every((n, i) => next[i] === n) ? old : next);
    };
    scan();
    // Lists, plan permissions and variant fields can arrive while a tour is open.
    const observer = new MutationObserver(changes => {
      if (changes.some(change => change.target instanceof Element && !change.target.closest(".swalk,.sf") &&
        [...change.addedNodes, ...change.removedNodes].some(node => node instanceof Element))) scan();
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [tour]);

  useLayoutEffect(() => {
    const panel = bar.current;
    const root = panel?.closest<HTMLElement>('[role="dialog"], main');
    if (!root || !panel || !step) return;
    const target = find(root, step[0]);
    if (!target) {
      setIndex(nextAvailable);
      return;
    }
    target.setAttribute("data-walk-current", "");
    const frame = requestAnimationFrame(() => {
      if (!panel.contains(document.activeElement)) {
        panel.querySelector("select")?.focus({ preventScroll: true });
      }
      reveal(target, panel);
    });
    return () => {
      cancelAnimationFrame(frame);
      target.removeAttribute("data-walk-current");
    };
    // Adding a variant updates the menu without scrolling the seller away from the new field.
  }, [step, repeat, nextAvailable]);

  useEffect(() => {
    if (!active || embedded) return;
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[role="dialog"],dialog[open]')) return;
      finish();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active, embedded, finish]);

  const chat = <GuideChat name={name} slug={store?.slug} url={store ? storeUrl(store) : undefined}
    tour={tour} available={available} showStep={go} embedded={embedded} active={active}/>;
  return <>
    <div ref={bar} className="swalk" data-open={active} data-compact={!active && compact} aria-label="Page walkthrough" role="region">
      {step ? <>
        <div className="swalk-head">
          <span className="swalk-number">{position + 1} / {available.length}</span>
          <div className="swalk-jump">
            <strong>{step[1]}</strong><ChevronDown size={16}/>
            <select aria-label="Jump to a step" value={index ?? ""} onChange={e => go(Number(e.target.value))}>
              {available.map(i => <option key={i} value={i}>{tour.steps[i][1]}</option>)}
            </select>
          </div>
          <button type="button" className="swalk-icon" onClick={finish} aria-label="Exit guide" title="Exit guide"><X size={17}/></button>
        </div>
        <p aria-live="polite" aria-atomic="true"><span className="sr-only">{step[1]}. </span>{step[2]}</p>
        <div className="swalk-controls">
          {chat}
          <button type="button" className="swalk-locate" onClick={() => go(index!)}><LocateFixed size={15}/> Show me</button>
          <button type="button" aria-label="Previous step" className="swalk-icon" disabled={position <= 0} onClick={() => go(available[position - 1])}><ArrowLeft size={17}/></button>
          <button type="button" className="swalk-start" onClick={() => position + 1 < available.length ? go(available[position + 1]) : finish()}>
            {position + 1 < available.length ? <>Next <ArrowRight size={15}/></> : <>Done <Check size={15}/></>}
          </button>
        </div>
        <div className="swalk-line" style={{width: (position + 1) / (available.length || 1) * 100 + "%"}}/>
      </> : !!available.length && <>
        {!compact && <div className="swalk-heading"><Compass size={19}/><strong>{tour.title}</strong></div>}
        <button className="swalk-start" type="button" onClick={() => go(available[0])}>
          {compact && <Compass size={15}/>} Guide me <ArrowRight size={15}/>
        </button>
        {!compact && <button type="button" className="swalk-icon" onClick={finish} title="Minimize guide" aria-label="Minimize guide"><X size={16}/></button>}
      </>}
    </div>
    {!active && chat}
  </>;
});
export default PageGuide;
