import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

// One clock per visible carousel. User pauses survive hover, tab changes and scrolling.
export function useRotation<T extends HTMLElement>(enabled: boolean, advance: () => void, seconds = 6) {
  const ref = useRef<T>(null);
  const tick = useRef(advance);
  const [paused, pause] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [running, run] = useState(false);
  useEffect(() => {
    tick.current = advance;
  }, [advance]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || paused) {
      run(false);
      return;
    }
    let visible = false;
    let timer: number | undefined;
    const update = () => {
      const active =
        visible &&
        !document.hidden &&
        !el.matches(":hover, :focus-within") &&
        !document.querySelector("dialog[open]");
      window.clearInterval(timer);
      run(active);
      if (active) timer = window.setInterval(() => tick.current(), seconds * 1000);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    const events = ["mouseenter", "mouseleave", "focusin", "focusout"];
    events.forEach((event) => el.addEventListener(event, update));
    document.addEventListener("visibilitychange", update);
    document.addEventListener("toggle", update, true);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (motion.matches) pause(true);
    };
    motion.addEventListener("change", reduce);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      events.forEach((event) => el.removeEventListener(event, update));
      document.removeEventListener("visibilitychange", update);
      document.removeEventListener("toggle", update, true);
      motion.removeEventListener("change", reduce);
    };
  }, [enabled, seconds, paused]);
  const toggle = (label: string) =>
    enabled && (
      <button type="button" aria-label={(paused ? "Play " : "Pause ") + label} onClick={() => pause(!paused)}>
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
    );
  return { ref, pause, running, toggle };
}
