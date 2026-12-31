import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { sellerOverview } from "@/services/api";

export function useSellerData<T>(section: string, load: (signal: AbortSignal) => Promise<T>, watch?: (data: T) => boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["seller", user?.id, section],
    queryFn: ({ signal }) => load(signal),
    refetchInterval: query => query.state.data !== undefined && watch?.(query.state.data) ? 45000 : false,
    enabled: !!user, retry: false, gcTime: 0,
  });
}
export const useOverview = (watchFirstOrder = false) =>
  useSellerData("overview", sellerOverview, data => watchFirstOrder && data.orderCount === 0);
export const amount = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR" });
