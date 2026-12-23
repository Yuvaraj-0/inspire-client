// Local preview tabs can use separate shop and admin identities without
// overwriting a saved sign-in or firing cross-tab storage events.
let previewToken: string | null = null;

export function setPreviewToken(value: string | null) {
  if (import.meta.env.DEV) previewToken = value;
}

export function sessionToken() {
  return (import.meta.env.DEV && previewToken) || localStorage.getItem("token");
}
