import { sessionToken } from "@/lib/sessionToken";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import { useState } from "react";
import { toast } from "sonner";
export const base = (slug?: string) =>
  slug ? "/api/public/" + encodeURIComponent(slug) + "/premium" : "/api/seller/premium";
export function useData<T>(path: string, slug?: string, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["premium", user?.id, slug, path],
    queryFn: ({ signal }) => request<T>(base(slug) + path, { signal }),
    retry: false,
    enabled,
    gcTime: 0,
  });
}
export function useAction(slug?: string) {
  const cache = useQueryClient();
  const { token } = useAuth();
  const [busy, set] = useState(false);
  async function send<T = unknown>(path: string, body: unknown = {}, method = "POST", message = "Saved") {
    if (busy) return;
    if (token !== sessionToken()) {
      toast.error("Session changed. Refresh before continuing.");
      return;
    }
    set(true);
    try {
      const result = await request<T>(base(slug) + path, { method, body: JSON.stringify(body) });
      await Promise.all(
        ["premium", "public-store"].map((scope) => cache.invalidateQueries({ queryKey: [scope] })),
      );
      if (message) toast.success(message);
      return result;
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      set(false);
    }
  }
  return { send, busy };
}
export type Rating = { average: number; count: number };
export type Review = {
  _id: string;
  title: string;
  rating: number;
  comment: string;
  images: string[];
  sellerReply?: string;
  productId: string;
  moderationStatus: string;
  reported: boolean;
  createdAt: string;
};
