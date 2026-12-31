const dashboardPaths = new Set(["/dashboard", "/dashboard/products", "/dashboard/orders", "/dashboard/settings", "/dashboard/website", "/dashboard/billing",...["reviews","customers","payments","marketing","marketing/campaigns","marketing/coupons","marketing/abandoned-carts","marketing/email","marketing/whatsapp","analytics","ai","settings/domain","website/branding"].map(path=>"/dashboard/"+path)]);

export function platformDestination(path: string) {
  return /^\/super-admin(?:\/(?:users|customers|stores|products|orders|plans|subscriptions|payments|revenue|tickets|reviews|announcements|guides|operations|staff|audit))?$/.test(path);
}

export const studioDestination = "/dashboard/website?collection=studio";

export function authDestination(value: string | null) {
  if (value && platformDestination(value)) return value;
  if (value === studioDestination || (value && /^\/dashboard\/orders\?order=[a-f0-9]{24}$/.test(value))) return value;
  if (value && /^\/s\/[a-z0-9-]{3,30}\/checkout\?via=whatsapp$/.test(value)) return value;
  if (value && /^\/s\/[a-z0-9-]{3,30}\/cart\?resume=[a-f0-9]{48}$/.test(value)) return value;
  return value && (dashboardPaths.has(value) || /^\/s\/[a-z0-9-]{3,30}\/(?:checkout|account(?:\/(?:profile|wishlist|addresses|settings|orders(?:\/[a-f0-9]{24}(?:\/track)?)?))?)$/.test(value)) ? value : "/";
}

export function authPage(path: "/signin" | "/signup", destination: string) {
  const target = authDestination(destination);
  return target === "/" ? path : path + "?returnTo=" + target;
}

const googleReturnKey = "googleReturnTo";

export function rememberGoogleDestination(destination: string) {
  sessionStorage.setItem(googleReturnKey, authDestination(destination));
}

export function takeGoogleDestination() {
  const destination = authDestination(sessionStorage.getItem(googleReturnKey));
  sessionStorage.removeItem(googleReturnKey);
  return destination;
}
