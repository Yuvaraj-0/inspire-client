import { useEffect, useState, FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { request } from "@/services/api";
export default function AccountAccess() {
  const [params] = useState(() => new URLSearchParams(location.hash.slice(1)));
  const [purpose, setPurpose] = useState(
    params.has("verify") ? "verify" : params.has("unsubscribe") ? "unsubscribe" : "reset",
  );
  const [done, setDone] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const token = params.get(purpose);
  useEffect(() => {
    history.replaceState(history.state, "", location.pathname);
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await request("/auth/email/" + (token ? "confirm" : "request"), {
        method: "POST",
        body: JSON.stringify({ purpose, token, ...Object.fromEntries(new FormData(e.currentTarget)) }),
      });
      setDone(
        token
          ? purpose === "unsubscribe"
            ? "Reminders stopped."
            : "Account updated. Sign in to continue."
          : "If the account is eligible, check your inbox for a link.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen grid place-items-center bg-slate-50 p-4">
      <form onSubmit={submit} className="max-w-md w-full space-y-5 bg-white border rounded-2xl p-7">
        <h1 className="text-2xl font-bold">Account access</h1>
        {done ? (
          <p role="status">{done}</p>
        ) : (
          <>
            {!token && (
              <>
                <label className="block">
                  Choose an action
                  <select
                    className="block w-full rounded-md border p-3"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                  >
                    <option value="reset">Reset password</option>
                    <option value="verify">Verify email</option>
                  </select>
                </label>
                <label className="block">
                  Account email
                  <Input type="email" name="email" autoComplete="email" required />
                </label>
              </>
            )}
            {token && purpose === "reset" && (
              <label className="block">
                New password · 12 characters minimum
                <Input type="password" name="password" autoComplete="new-password" required minLength={12} />
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            <Button disabled={busy}>
              {busy
                ? "Please wait…"
                : !token
                  ? "Send link"
                  : purpose === "reset"
                    ? "Save password"
                    : purpose === "verify"
                      ? "Verify email"
                      : "Stop reminders"}
            </Button>
          </>
        )}
        <Link className="block underline" to="/signin">
          Back to sign in
        </Link>
      </form>
    </main>
  );
}
