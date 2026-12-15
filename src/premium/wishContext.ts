import { createContext, useContext } from "react";
import type { Rating } from "./api";
type Values = { ratings?: Record<string, Rating>; list: string[]; toggle: (id: string) => void };
export const Context = createContext<Values | null>(null);
export function useMoveWish(id: string) {
  const ctx = useContext(Context);
  return () => {
    if (new URLSearchParams(location.search).get("move") && ctx?.list.includes(id)) ctx.toggle(id);
  };
}
