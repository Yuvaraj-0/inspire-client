import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { request } from "@/services/api";

export type Alert = { id: string; createdAt: string; amount: number; unread: boolean; test: boolean };
type Inbox = { unread: number; orders: Alert[] };
const endpoint = "/api/seller/mobile/alerts";

export function useOrderAlerts(owner: string) {
  const cache = useQueryClient();
  const [inbox, setInbox] = useState<Inbox>();
  const [banner, setBanner] = useState<Alert>();
  const [error, setError] = useState(false);
  const [reading, setReading] = useState(false);
  const previous = useRef<Inbox>();
  const retry = useRef<() => void>(() => {});
  const refresh = useCallback(() => retry.current(), []);

  useEffect(() => {
    let stopped = false;
    let timer: number;
    let controller: AbortController | undefined;
    let failures = 0;
    function pause() {
      controller?.abort();
      window.clearTimeout(timer);
    }
    function resume() {
      pause();
      if (!stopped && !document.hidden && navigator.onLine) void listen(false);
    }
    async function listen(wait: boolean) {
      const current = controller = new AbortController();
      const last = previous.current;
      const after = last?.orders[0]?.id || "none";
      const deadline = window.setTimeout(() => current.abort(), 45000);
      try {
        const result = await request<Inbox>(endpoint + (wait ? "?after=" + after : ""), {
          signal: current.signal, cache: "no-store",
        });
        if (stopped || current !== controller || current.signal.aborted) return;
        if (!Array.isArray(result.orders)) throw new Error();
        failures = 0;
        setError(false);
        const incoming = last && result.orders.find(row => row.unread && !last.orders.some(old => old.id === row.id));
        if (incoming) {
          setBanner(incoming);
          void cache.invalidateQueries({ queryKey: ["premium", owner] });
          for (const section of ["orders", "overview", "guide", "analytics", "customers", "products"])
            void cache.invalidateQueries({ queryKey: ["seller", owner, section] });
        }
        previous.current = result;
        setInbox(result);
      } catch {
        if (stopped || controller !== current || current.signal.aborted && !navigator.onLine) return;
        failures++;
        setError(true);
      } finally {
        window.clearTimeout(deadline);
        if (!stopped && controller === current && !document.hidden && navigator.onLine) {
          const waitMs = failures ? Math.min(30000, 1500 * 2 ** failures) : 450;
          timer = window.setTimeout(() => void listen(!failures), waitMs);
        }
      }
    }
    const stop = () => { stopped = true; pause(); };
    const hide = () => { pause(); controller = undefined; };
    const visibility = () => document.hidden ? hide() : resume();
    retry.current = resume;
    window.addEventListener("online", resume);
    window.addEventListener("offline", hide);
    window.addEventListener("seller-resume", resume);
    window.addEventListener("seller-pause", hide);
    window.addEventListener("account-signout", stop);
    document.addEventListener("visibilitychange", visibility);
    resume();
    return () => {
      stop();
      retry.current = () => {};
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", hide);
      window.removeEventListener("seller-resume", resume);
      window.removeEventListener("seller-pause", hide);
      window.removeEventListener("account-signout", stop);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [owner, cache]);

  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(undefined), 8500);
    return () => window.clearTimeout(timer);
  }, [banner]);

  const markRead = useCallback(async (id?: string) => {
    if (!inbox?.orders.length) return;
    setReading(true);
    try {
      await request(endpoint + "/read", {
        method: "PUT", body: JSON.stringify(id ? { ids: [id] } : { through: inbox.orders[0].id }),
      });
      if (!id || id === banner?.id) setBanner(undefined);
      refresh();
    } catch { toast.error("Couldn’t mark alerts as read. Please try again."); }
    finally { setReading(false); }
  }, [inbox, banner?.id, refresh]);
  return { inbox, banner, dismiss: () => setBanner(undefined), reading, markRead, error, refresh };
}
