import { useQuery } from "@tanstack/react-query";
import { request } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
export function Notices({ slug }: { slug?: string }) {
  const { user } = useAuth();
  const path = slug ? "/api/public/" + slug : "/api/seller";
  const { data } = useQuery({
    queryKey: ["notices", path, user?.id],
    queryFn: ({ signal }) => request<{ _id: string; body: string }[]>(path + "/announcements", { signal }),
    retry: false,
    gcTime: 0,
    refetchInterval: 60000,
  });
  return data?.length ? (
    <div role="status" className="mb-3 rounded-xl bg-indigo-50 p-3 text-center text-sm text-indigo-950">
      {data.map((n) => (
        <p key={n._id}>{n.body}</p>
      ))}
    </div>
  ) : null;
}
export function Replies() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["support-replies", user?.id],
    queryFn: ({ signal }) =>
      request<{ subject: string; replies: string[]; status: string }[]>("/api/seller/support/tickets", { signal }),
    gcTime: 0,
    retry: false,
  });
  return (
    <>
      {data
        ?.filter((t) => t.replies.length)
        .map((t, i) => (
          <details key={i}>
            <summary>Support reply · {t.status}</summary>
            <p>{t.subject}</p>
            {t.replies.map((r, j) => (
              <p key={j}>{r}</p>
            ))}
          </details>
        ))}
    </>
  );
}
