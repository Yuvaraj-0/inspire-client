import { endSellerPush, savedDevice } from "@/components/seller/pwa/device";
import { apiEndpoint } from "@/lib/apiEndpoint";
import { sellerApp } from "@/lib/sellerApp";
import { customHost } from "@/lib/domain";
import { authDestination, rememberGoogleDestination, takeGoogleDestination } from "@/lib/authDestination";
import { localPreview, previewLoginKey, savedSessionToken, setPreviewToken } from "@/lib/sessionToken";
import { checkSession } from "@/lib/sessionCheck";
import { SessionRecovery, type SessionNotice } from "@/components/SessionRecovery";
import { Navigate, useLocation } from "react-router-dom";
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";

export interface AuthUser {
  id: string;
  email: string;
  role: "admin" | "user";
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  openLocalPreview?: () => void;
  resumeSession?: () => void;
  loginWithGoogle: (destination: string) => void;
  handleGoogleCallback: () => Promise<boolean>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  if (import.meta.env.DEV && !customHost && localPreview()) {
    return <LocalAccess>{children}</LocalAccess>;
  }
  return <StandardAuth>{children}</StandardAuth>;
};

function LocalAccess({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const [manual, setManual] = useState(() => !!sessionStorage.getItem(previewLoginKey));
  function closePreview() {
    void endSellerPush();
    setPreviewToken(null);
    sessionStorage.setItem(previewLoginKey, "signed-out");
    sessionStorage.removeItem("store-checkout-sign-in");
    sessionStorage.removeItem("guest-tracking-handoff");
    takeGoogleDestination();
    window.dispatchEvent(new Event("account-signout"));
    setManual(true);
  }
  function openPreview() {
    sessionStorage.removeItem(previewLoginKey);
    setManual(false);
  }
  // The ordinary dashboard guards send signed-out visitors to the correct return URL.
  if (manual) return <StandardAuth openLocalPreview={openPreview}>{children}</StandardAuth>;
  const destination = authDestination(new URLSearchParams(search).get("returnTo"));
  const entry = /^\/(signin|signup|auth\/callback)\/?$/.test(pathname);
  const target = entry ? (destination === "/" ? "/dashboard" : destination) : pathname;
  const workspace = /^\/(super-admin|admin)(\/|$)/.test(target) ? "admin" : "shop";
  return <PreviewSession key={workspace} workspace={workspace} logout={closePreview} redirectTo={entry ? target : undefined}>
    {children}
  </PreviewSession>;
}

function PreviewSession({ workspace, redirectTo, logout, children }: {
  workspace: string; redirectTo?: string; logout: () => void; children: ReactNode;
}) {
  type Session = { user: AuthUser; token: string };
  const [state, setState] = useState<Session | "loading" | "offline" | "normal">("loading");
  const [attempt, setAttempt] = useState(0);
  function reopen() {
    setState("loading");
    setAttempt(value => value + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function start() {
      const response = await fetch(apiEndpoint("/auth/preview-session"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspace }), cache: "no-store", redirect: "error", signal,
      });
      // A normal API has no preview route. Leave its existing login flow intact.
      if (response.status === 404) {
        if (!signal.aborted) setState("normal");
        return;
      }
      if (!response.ok) throw new Error();
      const session: Session = await response.json();
      if (!session.token || !session.user?.id) throw new Error();
      if (signal.aborted) return;
      setPreviewToken(session.token);
      setState(session);
      window.addEventListener("seller-session-expired", reopen);
    }
    start().catch(() => { if (!signal.aborted) setState("offline"); });
    return () => {
      controller.abort();
      window.removeEventListener("seller-session-expired", reopen);
      setPreviewToken(null);
    };
  }, [workspace, attempt]);
  if (state === "normal") return <StandardAuth>{children}</StandardAuth>;
  if (state === "loading") return <main role="status" className="p-8">Opening local preview…</main>;
  if (state === "offline") return (
    <main className="mx-auto max-w-lg space-y-4 p-8 text-center">
      <p>Could not open the local preview. Check the preview API.</p>
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={reopen}>
        Retry
      </button>
    </main>
  );
  return <AuthContext.Provider value={{
    ...state, isAdmin: state.user.role === "admin", loading: false, sessionExpired: false,
    logout, login: async () => reopen(), register: async () => reopen(),
    loginWithGoogle: reopen, handleGoogleCallback: async () => false,
  }}>{redirectTo ? <Navigate replace to={redirectTo}/> : children}</AuthContext.Provider>;
}

const dashboardPage = () => /^\/(dashboard|super-admin)(\/|$)/.test(location.pathname);
const retryDelays = [1500, 4500];
const readTimeout = 35000;

function StandardAuth({ children, openLocalPreview }: { children: ReactNode; openLocalPreview?: () => void }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [notice, setNotice] = useState<SessionNotice | null>(null);
  const [attempt, setAttempt] = useState(0);

  const clearSession = useCallback((expired: boolean) => {
    void endSellerPush();
    sessionStorage.removeItem("store-checkout-sign-in");
    sessionStorage.removeItem("guest-tracking-handoff");
    window.dispatchEvent(new Event("account-signout"));
    takeGoogleDestination();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("admin_access");
    setNotice(null);
    setLoading(false);
    setSessionExpired(expired);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const expired = () => {
      if (dashboardPage()) clearSession(true);
    };
    // Another tab may have signed out or switched to a different store owner.
    const sync = (event: StorageEvent) => {
      if ((event.key === "token" || event.key === null) && dashboardPage()) {
        window.location.reload();
      }
    };
    window.addEventListener("seller-session-expired", expired);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("seller-session-expired", expired);
      window.removeEventListener("storage", sync);
    };
  }, [clearSession]);

  useEffect(() => {
    const savedToken = customHost ? null : savedSessionToken();
    if (!savedToken) {
      setLoading(false);
      return;
    }

    const dashboard = dashboardPage();
    let cancelled = false;
    let controller: AbortController;
    let timeout: number, retryTimer: number;
    const started = Date.now();
    const slow = dashboard ? window.setTimeout(() => setNotice({ state: "waiting" }), 3000) : undefined;
    function isCurrent() {
      if (cancelled) return false;
      if (savedSessionToken() === savedToken) return true;
      setNotice(null);
      setLoading(false);
      return false;
    }
    async function restore(index: number) {
      if (!isCurrent()) return;
      controller = new AbortController();
      // Bound each read, including the response body. Only dashboard reads get retries.
      if (dashboard) timeout = window.setTimeout(() => controller.abort(), readTimeout);
      const result = await checkSession(savedToken, controller.signal);
      window.clearTimeout(timeout);
      window.clearTimeout(slow);
      if (!isCurrent()) return;
      setNotice(null);
      if (result.state === "expired") {
        if (dashboard) clearSession(true);
        else {
          void endSellerPush();
          localStorage.removeItem("token");
          localStorage.removeItem("user");
        }
      } else if (result.state === "verified") {
        setUser(result.account);
        setToken(savedToken);
      } else if (dashboard) {
        const transient = result.issue === "network" || result.issue === "unavailable";
        // An initial slow start can use the full timeout. Allow one more read in that case.
        if (transient && !result.retryAfter && index < retryDelays.length &&
            (index === 0 || Date.now() - started < readTimeout)) {
          setNotice({ state: "retrying" });
          retryTimer = window.setTimeout(() => restore(index + 1), retryDelays[index]);
          return;
        }
        setNotice(result);
      }
      setLoading(false);
    }
    void restore(0);
    return () => {
      cancelled = true;
      controller?.abort();
      window.clearTimeout(timeout);
      window.clearTimeout(slow);
      window.clearTimeout(retryTimer);
    };
  }, [attempt, clearSession]);

  // Re-read a new login from another tab without unmounting a confirmed guest receipt.
  const resumeSession = useCallback(() => setAttempt(value => value + 1), []);
  const retry = useCallback(() => {
    setNotice(null);
    setLoading(true);
    setAttempt(value => value + 1);
  }, []);
  useEffect(() => {
    if (notice?.state !== "failed" || notice.issue !== "offline") return;
    if (navigator.onLine) return retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [notice, retry]);

  const saveSession = (t: string, u: AuthUser) => {
    const device = savedDevice();
    if (device && device.owner !== u.id) void endSellerPush();
    setSessionExpired(false);
    if (openLocalPreview) sessionStorage.setItem(previewLoginKey, "manual");
    localStorage.setItem("token", t);
    localStorage.setItem("user", JSON.stringify(u));
    setToken(t);
    setUser(u);
  };

  const login = async (email: string, password: string) => {
    const res = await fetch(apiEndpoint("/auth/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: "Login failed" }));
      throw new Error(data.error || "Login failed");
    }
    const data = await res.json();
    saveSession(data.token, data.user);
  };

  const register = async (email: string, password: string) => {
    const res = await fetch(apiEndpoint("/auth/register"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: "Registration failed" }));
      throw new Error(data.error || "Registration failed");
    }
    const data = await res.json();
    saveSession(data.token, data.user);
  };

  const loginWithGoogle = (destination: string) => {
    if (sellerApp) return sellerApp.google(destination);
    rememberGoogleDestination(destination);
    window.location.href = apiEndpoint("/auth/google") + (import.meta.env.MODE === "storefront" ? "?site=storefront" : "");
  };

  const handleGoogleCallback = async () => {
    const params = new URLSearchParams(window.location.search);
    const callbackToken = new URLSearchParams(window.location.hash.slice(1)).get("token") || params.get("token");
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (!callbackToken || params.has("error")) return false;
    try {
      const res = await fetch(apiEndpoint("/auth/me"), {
        headers: { Authorization: `Bearer ${callbackToken}` },
      });
      if (!res.ok) return false;
      const account: AuthUser = await res.json();
      saveSession(callbackToken, account);
      return true;
    } catch {
      return false;
    }
  };

  const logout = () => clearSession(false);

  if (notice) return <SessionRecovery notice={notice} retry={retry} signIn={logout} />;

  const isAdmin = user?.role === "admin";

  return (
    <AuthContext.Provider value={{ 
      user, token, loading, sessionExpired, login, register, logout, openLocalPreview,
      loginWithGoogle, handleGoogleCallback, resumeSession,
      isAdmin 
    }}>
      {loading ? <main role="status" className="p-8 text-center">Loading account…</main> : children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
