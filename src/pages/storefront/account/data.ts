import { sessionToken } from "@/lib/sessionToken";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { request, type ApiOrder, type CartItemApi, type Delivery, type SellerOrder } from "@/services/api";
import { useShop } from "../Storefront";

export type Address = Omit<Delivery, "email"> & { id: string; label: string; isDefault: boolean };
export type Profile = {
  name: string;
  phone: string;
  email: string;
  since: string;
  hasPassword: boolean;
  google: boolean;
  avatar: string;
  addresses: Address[];
};
export type Status = ApiOrder["status"];
export type Purchase = Pick<
  SellerOrder,
  "id" | "status" | "address" | "createdAt" | "updatedAt" | "totalAmount" | "paymentMethod" | "shipping"
> & {
  email?: string;
  discount?:{code:string;amount:number};paid: boolean;
  items: (CartItemApi & { lineAmount?: number })[];
  history?: { status: Status; changedAt: string }[];
};
export type SavedShipment = Pick<Purchase, "id" | "status" | "shipping" | "history" | "createdAt" | "updatedAt"> & {
  trackingOnly: true;
};
export type CustomerOrder = Purchase | SavedShipment;
export type Overview = { total: number; active: number; delivered: number; recent: CustomerOrder[] };
export type OrderPage = { orders: CustomerOrder[]; more: boolean };

export function useCustomer() {
  const { store, root } = useShop();
  const { user, token } = useAuth();
  const cache = useQueryClient();
  const key = ["customer", store.id, user?.id];
  const path = root + "/account";
  function call<T>(url: string, method = "GET", body?: unknown, signal?: AbortSignal) {
    if (!token || sessionToken() !== token)
      return Promise.reject(new Error("Please sign in again."));
    return request<T>("/api/public/" + store.slug + "/account" + url, {
      method,
      body: body instanceof FormData ? body : JSON.stringify(body),
      signal,
    });
  }
  return { path, call, key, user, refresh: () => cache.invalidateQueries({ queryKey: key }) };
}

export function useCustomerQuery<T>(url: string, poll = false) {
  const { key, call, user } = useCustomer();
  return useQuery({
    queryKey: [...key, url],
    queryFn: ({ signal }) => call<T>(url, "GET", undefined, signal),
    enabled: !!user,
    retry: false,
    gcTime: 0,
    staleTime: url === "/profile" ? 30000 : 0,
    refetchInterval: (query) => {
      const order = query.state.data as Purchase | undefined;
      return poll && order && !["delivered", "cancelled"].includes(order.status) ? 25000 : false;
    },
    refetchIntervalInBackground: false,
  });
}
export const useProfile = () => useCustomerQuery<Profile>("/profile");
export const date = (value?: string, time = false) =>
  value
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", ...(time && { timeStyle: "short" }) })
    : "";
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
