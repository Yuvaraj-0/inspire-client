import { apiEndpoint } from "@/lib/apiEndpoint";

// Local preview tabs can use separate shop and admin identities without
// overwriting a saved sign-in or firing cross-tab storage events.
let previewToken: string | null = null;

export const localPreview = () => import.meta.env.DEV && window.location.origin === "http://localhost:8080" &&
  apiEndpoint("") === "http://localhost:3001";
export const previewLoginKey = "techvstore:local-login";

export function setPreviewToken(value: string | null) {
  if (import.meta.env.DEV) previewToken = value;
}

export function savedSessionToken() {
  // Signing out of a preview must not silently switch to another tab's saved account.
  if (localPreview() && sessionStorage.getItem(previewLoginKey) === "signed-out") return null;
  return localStorage.getItem("token");
}

export function sessionToken() {
  return (import.meta.env.DEV && previewToken) || savedSessionToken();
}
