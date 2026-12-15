const dashboardPaths = new Set(["/super-admin", "/dashboard", "/dashboard/products", "/dashboard/orders", "/dashboard/settings", "/dashboard/website", "/dashboard/billing",...["reviews","customers","payments","marketing","marketing/campaigns","marketing/coupons","marketing/abandoned-carts","analytics","ai","settings/domain","website/branding"].map(path=>"/dashboard/"+path)]);

export function authDestination(value: string | null) {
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
