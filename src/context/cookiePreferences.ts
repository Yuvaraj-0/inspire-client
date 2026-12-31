import { createContext, useContext } from "react";

export const CookiePreferences = createContext({
  optional: false,
  openSettings: (_trigger: HTMLButtonElement) => {},
});

export const useCookiePreferences = () => useContext(CookiePreferences);

export type CookieChoice = "accepted" | "rejected";
const preference = "techvstore_cookies";
const day = 24 * 60 * 60;
const sidebar = "sidebar:state";

function setCookie(name: string, value: string, maxAge: number) {
  try {
    if (!maxAge && !document.cookie.split("; ").some(pair => pair.startsWith(name + "="))) return;
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
  } catch {
    // A blocked cookie must not prevent someone from using the site.
  }
}

export function readChoice(): CookieChoice | null {
  try {
    const prefix = preference + "=";
    const value = document.cookie.split("; ").find(pair => pair.startsWith(prefix))?.slice(prefix.length);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function saveChoice(choice: CookieChoice) {
  setCookie(preference, choice, 180 * day);
}

export function rememberSidebar(open: boolean) {
  setCookie(sidebar, String(open), 7 * day);
}

export function clearOptionalStorage() {
  setCookie(sidebar, "", 0);
  try {
    // Leave checkout handoffs, saved carts, wishlists and account sessions alone.
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith("viewed:") || key.startsWith("hide:")) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in private browsing.
  }
}
