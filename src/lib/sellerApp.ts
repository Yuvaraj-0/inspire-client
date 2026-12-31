// Only the installed Android app provides native subscription checkout.
export type SubscriptionCheckout = {
  key: string;
  subscriptionId: string;
  name: string;
  amount: number;
};
type SellerApp = {
  site: string;
  checkout?: (options: SubscriptionCheckout) => Promise<"submitted" | "cancelled">;
  google: (destination: string) => void;
  browse: (url: string) => void;
};
export let sellerApp: SellerApp | undefined;
export function installSellerApp(app: SellerApp) { sellerApp = app; }
