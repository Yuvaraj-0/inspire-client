import { createContext } from "react";
export const InspectedSlide = createContext<string | undefined>(undefined);
// Private identities follow unsaved rows through immutable updates and reordering.
// They never become properties of the website draft or its API payload.
const ids = new WeakMap<object, string>();
let next = 0;
export function previewRow(row: object) {
  if (!ids.has(row)) ids.set(row, "row-" + ++next);
  return ids.get(row)!;
}
export function updateRow<T extends object>(row: T, patch: Partial<T>): T {
  const updated = { ...row, ...patch };
  ids.set(updated, previewRow(row));
  return updated;
}
