import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { sellerOverview } from "@/services/api";

export function useSellerData<T>(section: string, load: (signal: AbortSignal) => Promise<T>) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["seller", user?.id, section],
    queryFn: ({ signal }) => load(signal),
    enabled: !!user, retry: false, gcTime: 0,
  });
}
export const useOverview = () => useSellerData("overview", sellerOverview);
export const amount = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR" });
