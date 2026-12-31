import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

let channel: BroadcastChannel | undefined;
function invalidate(cache: QueryClient) {
  return cache.invalidateQueries({predicate: ({queryKey:[scope,,section]}) =>
    scope === "public-plans" || scope === "public-store" || scope === "whatsapp" ||
    (scope === "seller" && ["billing","overview","guide","website","support","store"].includes(String(section)))
  });
}

// Send only a signal. Each tab reloads its own permissions from the API.
export function PlanRefresh() {
  const cache = useQueryClient();
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    channel = new BroadcastChannel("store-plan-changed");
    channel.onmessage = () => { void invalidate(cache); };
    return () => { channel?.close(); channel = undefined; };
  },[cache]);
  return null;
}

export function planChanged(cache: QueryClient) {
  channel?.postMessage("refresh");
  return invalidate(cache);
}
