import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { ArrowLeft, ChevronRight, Scan, X } from "lucide-react";
import type { Inspector } from "./useInspector";
import { copyPages } from "@/lib/storefrontCopy";

function reveal(el: HTMLElement, screen: HTMLElement) {
  // Child rails scroll in layout pixels. The outer screen scrolls in unzoomed pixels.
  for (let parent = el.parentElement; parent && parent !== screen; parent = parent.parentElement) {
    if (!/(auto|scroll)/.test(getComputedStyle(parent).overflowX)) continue;
    const box = parent.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const scale = box.width / (parent.offsetWidth || 1) || 1;
    const x = r.left < box.left || r.right > box.right ? (r.left + r.right - box.left - box.right) / 2 / scale : 0;
    const y = r.top < box.top || r.bottom > box.bottom ? (r.top - box.top) / scale : 0;
    if (x || y) parent.scrollBy({ left: x, top: y, behavior: "instant" });
  }
  const bounds = screen.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (r.top < bounds.top + 12 || r.bottom > bounds.bottom - 12) {
    const margin = Math.max(14, (screen.clientHeight - r.height) / 2);
    screen.scrollBy({ top: r.top - bounds.top - margin, behavior: "instant" });
  }
}

// Several designs render the same invitation in more than one place.
function locationName(el?: HTMLElement) {
  if (!el) return "";
  if (el.closest(".sf-header")) return "Header";
  if (el.closest(".sf-footer,.sf-further")) return "Footer";
  if (el.closest(".sf-assist,[data-home-contact]")) return "Contact section";
  if (el.closest(".sf-editions")) return "Promotions";
  if (el.closest(".sf-hero")) return "Banner";
  if (el.closest(".sf-shelf")) return "Featured products";
  if (el.closest(".sf-categories")) return "Collections";
  return "";
}

export function PreviewFocus({
  inspector,
  root,
  width,
  design,
}: {
  inspector: Inspector;
  root: RefObject<HTMLElement>;
  width: number;
  design: string;
}) {
  const { active, quick, close, jump, inspection } = inspector;
  const [position, setPosition] = useState({ count: 0, index: 0, name: "", identity: "" });
  const cycle = useRef<() => void>();
  const selector = active?.selector;
  const identity = active?.id;
  useLayoutEffect(() => {
    const screen = root.current?.querySelector<HTMLElement>(":scope > .tg-screen");
    if (!identity || !screen) return;
    let frame = 0;
    let index = 0;
    let previous: HTMLElement | undefined;
    let opened: HTMLDetailsElement | undefined;
    let lastTop = -1;
    let lastWidth = 0;
    const resize = new ResizeObserver(() => schedule());
    const mutation = new MutationObserver(() => schedule());
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    function measure() {
      if (selector && identity?.startsWith("faq.answer.")) {
        const details = screen!.querySelector(selector)?.closest("details");
        if (details && !details.open) {
          opened = details;
          details.open = true;
        }
      }
      const nodes = selector
        ? Array.from(screen!.querySelectorAll<HTMLElement>(selector)).filter((el) => {
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") return false;
            if (el.matches("img") && !(el as HTMLImageElement).getAttribute("src")) return false;
            return true;
          })
        : [];
      if (index >= nodes.length) index = 0;
      const next = nodes[index];
      if (next !== previous) {
        if (previous) {
          previous.removeAttribute("data-field-active");
          resize.unobserve(previous);
        }
        if (next) {
          next.setAttribute("data-field-active", identity!);
          resize.observe(next);
        }
        lastTop = -1;
        previous = next;
      }
      const name = locationName(next);
      setPosition((old) =>
        old.count === nodes.length && old.index === index && old.identity === identity && old.name === name
          ? old
          : { count: nodes.length, index, name, identity },
      );
      if (next) {
        const top = next.getBoundingClientRect().top - screen!.getBoundingClientRect().top + screen!.scrollTop;
        if (lastTop === -1 || Math.abs(lastTop - top) > 2 || lastWidth !== screen!.clientWidth)
          reveal(next, screen!);
        lastWidth = screen!.clientWidth;
        lastTop = top;
      }
    }
    cycle.current = () => {
      index++;
      schedule();
    };
    resize.observe(screen);
    mutation.observe(screen, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class", "src", "open", "data-slide"],
    });
    screen.addEventListener("load", schedule, true);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      if (opened) opened.open = false;
      screen.removeEventListener("load", schedule, true);
      previous?.removeAttribute("data-field-active");
      resize.disconnect();
      mutation.disconnect();
    };
  }, [root, identity, selector, active?.page, width, design, quick, inspection]);
  if (!active) return null;
  const ready = position.identity === identity;
  const found = ready && selector && position.count > 0;
  const message = active.missing || "No visible match. This design may omit it, or it may need content first.";
  return (
    <div className="fe-status">
      {quick && (
        <button className="fe-back" type="button" onClick={() => close()}>
          <ArrowLeft size={17} /> Back to editing
        </button>
      )}
      <div role="status" aria-live="polite">
        <Scan size={17} aria-hidden />
        <div>
          <strong>{active.title}</strong>
          <span>
            {active.page && copyPages[active.page]}
            {found && position.name && " · " + position.name}
            {active.width === 390 ? " · Phone" : active.width === 1200 ? " · Desktop" : ""}
          </span>
        </div>
        {found && position.count > 1 && (
          <button type="button" onClick={() => cycle.current?.()} aria-label="Next location">
            {position.index + 1} / {position.count} <ChevronRight size={15} />
          </button>
        )}
        {!quick && (
          <button type="button" aria-label="Clear highlight" onClick={() => close()}>
            <X size={16} />
          </button>
        )}
      </div>
      {ready && !found && (
        <div className="fe-reason">
          {message}
          {active.shortcut && (
            <button type="button" onClick={() => jump(active.shortcut!)}>
              Go to setting
            </button>
          )}
        </div>
      )}
    </div>
  );
}
