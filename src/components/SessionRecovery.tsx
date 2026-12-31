import { useEffect, useState } from "react";
import { LoaderCircle, RefreshCw, WifiOff, Clock3, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SessionIssue } from "@/lib/sessionCheck";

export type SessionNotice =
  | { state: "waiting" | "retrying" }
  | { state: "failed"; issue: SessionIssue; retryAfter?: number };

const messages = {
  waiting: ["Checking your sign-in", "The server is taking longer than usual. Keep this page open while we connect."],
  retrying: ["Reconnecting to your dashboard", "We’ll check your saved sign-in again automatically. You can stay on this page."],
  offline: ["You’re offline", "Reconnect to Wi-Fi or mobile data. We’ll try again as soon as you’re back online."],
  network: ["Can’t reach the sign-in service", "Check your connection or try another network, then select Retry."],
  unavailable: ["Sign-in is temporarily unavailable", "Your sign-in is still saved. Wait a minute, then select Retry."],
  busy: ["Too many sign-in checks", "Wait a moment before trying again. You don’t need to reset your password."],
  blocked: ["The sign-in check was blocked", "Try another network or sign in with a different account."],
  invalidResponse: ["We couldn’t verify your account", "Reload this page. If the problem continues, try signing in again."],
};

function RetryButton({ retryAfter, retry }: { retryAfter?: number; retry: () => void }) {
  const [now, setNow] = useState(Date.now);
  const remaining = retryAfter ? Math.ceil((retryAfter - now) / 1000) : 0;
  const cooldown = remaining > 0;
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);
  return (
    <Button type="button" size="lg" disabled={cooldown} onClick={retry}>
      <RefreshCw aria-hidden />{cooldown ? `Retry in ${remaining}s` : "Retry"}
    </Button>
  );
}

export function SessionRecovery({ notice, retry, signIn }: {
  notice: SessionNotice; retry: () => void; signIn: () => void;
}) {
  const failed = notice.state === "failed";
  const reason = failed ? notice.issue : notice.state;
  const [title, help] = messages[reason];
  const Icon = !failed ? LoaderCircle : reason === "offline" ? WifiOff : reason === "busy" ? Clock3 : AlertCircle;
  return (
    <main className="grid min-h-screen place-items-center bg-muted/40 px-4 py-8">
      <section className="w-full max-w-md rounded-2xl border bg-card p-6 text-center text-card-foreground shadow-sm sm:p-8">
        <div className="mb-6 inline-flex items-center gap-2 font-heading text-lg font-bold">
          <img src="/techvstore.svg" width={30} height={30} alt="" />TechVStore
        </div>
        <div role={failed ? "alert" : "status"}>
          <Icon aria-hidden className={`mx-auto mb-3 size-7 text-primary ${failed ? "" : "motion-safe:animate-spin"}`} />
          <h1 className="font-heading text-xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {failed && notice.retryAfter ? "Your sign-in is still saved. Select Retry when it becomes available." : help}
          </p>
        </div>
        {failed && <>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <RetryButton retryAfter={notice.retryAfter} retry={retry} />
            <Button type="button" size="lg" variant="outline" onClick={signIn}>Sign in again</Button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Choosing “Sign in again” clears your saved sign-in in this browser.
          </p>
          <a className="mt-4 inline-block text-sm font-medium underline underline-offset-4"
            href="mailto:yuvaraj012ls@gmail.com?subject=TechVStore%20dashboard%20sign-in%20help">
            Email support
          </a>
        </>}
      </section>
    </main>
  );
}
