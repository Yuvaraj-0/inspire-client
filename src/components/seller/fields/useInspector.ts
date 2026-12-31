import { createContext, useLayoutEffect, useRef, useState } from "react";
import type { WebsiteDraft } from "@/services/api";
import type { CopyPage } from "@/lib/storefrontCopy";
import { pageFields, resolveField, type FieldInfo } from "./registry";
export interface FieldActions {
  register: (el: HTMLElement, info: FieldInfo) => () => void;
  inspect: (info: FieldInfo, el: HTMLElement, explicit: boolean) => void;
  current?: string;
}
export const FieldContext = createContext<FieldActions | null>(null);

const wide = () => matchMedia("(min-width:1024px)").matches;
const control = (host: HTMLElement) =>
  host.querySelector<HTMLElement>("input:not([hidden]),select,textarea") ||
  host.closest(".store-logo")?.querySelector<HTMLElement>("button:not(.fe-actions *)") ||
  host.querySelector<HTMLElement>("button");

function remember(host: HTMLElement) {
  const element = control(host);
  const fallback = host.closest<HTMLElement>("[data-editor],.sw-brand");
  const text = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element : undefined;
  const start = text?.selectionStart,
    end = text?.selectionEnd,
    direction = text?.selectionDirection;
  const y = window.scrollY;
  return () => {
    const destination = element?.isConnected ? element : fallback;
    if (!destination?.isConnected) return;
    if (destination === fallback) destination.tabIndex = -1;
    destination.focus({ preventScroll: true });
    if (text?.isConnected && start != null && end != null) text.setSelectionRange(start, end, direction || "none");
    window.scrollTo({ top: y, behavior: "instant" });
    const rect = destination.getBoundingClientRect();
    if (rect.bottom > innerHeight || rect.top < 150)
      destination.scrollIntoView({ block: "center", behavior: "instant" });
  };
}

// Leave the actual form mounted. Only the preview pane is promoted to a temporary modal.
function isolate(pane: HTMLElement) {
  const inactive: HTMLElement[] = [];
  for (let el: HTMLElement | null = pane; el && el !== document.body; el = el.parentElement) {
    for (const child of Array.from(el.parentElement?.children || [])) {
      if (child !== el && child instanceof HTMLElement && !child.inert) {
        inactive.push(child);
        child.inert = true;
      }
    }
  }
  const overflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  return () => {
    inactive.forEach((el) => (el.inert = false));
    document.body.style.overflow = overflow;
  };
}

export function useInspector(
  draft: WebsiteDraft,
  count: number,
  selectPage: (page: CopyPage) => void,
) {
  const hosts = useRef(new Map<HTMLElement, FieldInfo>());
  const panel = useRef<HTMLDivElement>(null);
  const [request, setRequest] = useState<FieldInfo>();
  const [quick, setQuick] = useState(false);
  const [destination, focus] = useState<string>();
  const restore = useRef<() => void>();
  const returning = useRef(false);
  const pending = useRef<string>();
  const marker = useRef("");
  const guideFrame = useRef(0);
  const active = request && resolveField(request, draft, count);
  const [inspection, refresh] = useState(0);
  const clear = () => setRequest(undefined);
  const lookup = (id: string) => Array.from(hosts.current).find(([, f]) => f.id === id);
  function close(to?: string) {
    if (!quick) {
      clear();
      if (to) focus(to);
      return;
    }
    pending.current = to;
    if (history.state?.fieldPreview === marker.current) history.back();
    else setQuick(false);
  }
  function jump(id: string) {
    const page = pageFields.find((f) => f.id === id)?.page;
    if (page) selectPage(page);
    close(id);
  }
  useLayoutEffect(() => {
    if (!destination || quick) return;
    const host = lookup(destination)?.[0];
    focus(undefined);
    if (!host) return;
    for (let el: HTMLElement | null = host; el; el = el.parentElement) {
      if (el instanceof HTMLDetailsElement) el.open = true;
    }
    const target = control(host);
    target?.focus({ preventScroll: true });
    host.scrollIntoView({ block: "center", behavior: "instant" });
  }, [destination, quick]);
  useLayoutEffect(() => {
    if (!quick) {
      if (restore.current) {
        returning.current = true;
        if (pending.current) focus(pending.current);
        else restore.current();
        pending.current = undefined;
        restore.current = undefined;
        returning.current = false;
      }
      return;
    }
    const pane = panel.current!;
    const release = isolate(pane);
    const back = pane.querySelector<HTMLButtonElement>(".fe-back")!;
    back.focus({ preventScroll: true });
    const pop = () => {
      if (history.state?.fieldPreview === marker.current) return;
      setQuick(false);
      setRequest(undefined);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (history.state?.fieldPreview === marker.current) history.back();
        else pop();
      } else if (e.key === "Tab") {
        const nodes = Array.from(pane.querySelectorAll<HTMLElement>("button:not(:disabled),[tabindex='0']")).filter(
          (el) => el.offsetWidth && !el.closest("[inert]"),
        );
        const edge = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === back) {
          e.preventDefault();
          edge?.focus();
        } else if (!e.shiftKey && document.activeElement === edge) {
          e.preventDefault();
          back.focus();
        }
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", key, true);
    return () => {
      release();
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", key, true);
    };
  }, [quick]);
  useLayoutEffect(() => {
    if (quick || !request) return;
    const current = lookup(request.id)?.[1];
    if (!current) clear();
    else if (request.title !== current.title) setRequest(current);
  }, [draft, request, quick]);
  useLayoutEffect(() => () => cancelAnimationFrame(guideFrame.current), []);

  const actions: FieldActions = {
    current: active?.id,
    register(host, info) {
      hosts.current.set(host, info);
      return () => hosts.current.delete(host);
    },
    inspect(info, host, explicit) {
      if (returning.current || quick) return;
      if (!info.selector) {
        clear();
        return;
      }
      if (!wide() && !explicit) return;
      if (!wide() || (explicit && host.closest(".sw-brand"))) {
        restore.current = remember(host);
        marker.current = crypto.randomUUID();
        history.pushState({ ...history.state, fieldPreview: marker.current }, "", location.href);
        setQuick(true);
      }
      if (explicit && wide() && !host.closest(".sw-brand")) {
        control(host)?.focus({ preventScroll: true });
        refresh((n) => n + 1);
      }
      setRequest(info);
    },
  };
  function visit(selector: string) {
    cancelAnimationFrame(guideFrame.current);
    clear();
    guideFrame.current = requestAnimationFrame(() => {
      const target = panel.current?.closest(".sd-site")?.querySelector(selector);
      const host =
        target?.closest<HTMLElement>("[data-field]") ||
        target?.querySelector<HTMLElement>(
          '[data-field="hero.heading"], [data-field="about.brandStory"], [data-field^="promotion.heading."]',
        ) ||
        target?.querySelector<HTMLElement>("[data-field]:has(.fe-eye)");
      const info = host && hosts.current.get(host);
      if (info && host && !host.closest(".sw-brand")) actions.inspect(info, host, false);
    });
  }
  function reverse(screen: HTMLElement, x: number, y: number, width: number) {
    if (quick) return false;
    const candidates = [...hosts.current.values(), ...pageFields];
    let hit: FieldInfo | undefined;
    let area = Infinity;
    for (const info of candidates) {
      if (!info.selector || info.secondary || (info.width && info.width !== (width === 390 ? 390 : 1200))) continue;
      // The header, footer and their navigation controls are shared across pages.
      if (
        info.page &&
        info.page !== screen.dataset.page &&
        !info.id.startsWith("labels.") &&
        !["logo", "announcement.text"].includes(info.id)
      )
        continue;
      const selector = info.slide && info.slide !== active?.slide ? info.tileSelector : info.selector;
      if (!selector) continue;
      for (const el of screen.querySelectorAll<HTMLElement>(selector)) {
        if (el.closest("[data-item]")) continue;
        if (
          info.id === "labels.contactHeading" &&
          screen.dataset.page !== "home" &&
          !el.hasAttribute("data-invitation")
        )
          continue;
        if (active?.slide && !info.slide && el.closest(".sf-hero") && info.id.startsWith("hero.")) continue;
        const r = el.getBoundingClientRect();
        if (x >= r.left && x < r.right && y >= r.top && y < r.bottom && r.width * r.height < area) {
          area = r.width * r.height;
          hit = info;
        }
      }
    }
    if (hit) jump(hit.id);
    return !!hit;
  }
  return { actions, active, clear, panel, quick, close, jump, reverse, visit, inspection };
}
export type Inspector = ReturnType<typeof useInspector>;
