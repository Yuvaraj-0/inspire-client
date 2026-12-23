import { apiEndpoint } from "@/lib/apiEndpoint";
import { customHost } from "@/lib/domain";
import { authDestination, rememberGoogleDestination, takeGoogleDestination } from "@/lib/authDestination";
import { setPreviewToken } from "@/lib/sessionToken";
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
  loginWithGoogle: (destination: string) => void;
  handleGoogleCallback: () => Promise<boolean>;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  if (import.meta.env.DEV && !customHost && window.location.origin === "http://localhost:8080" &&
      apiEndpoint("") === "http://localhost:3001") {
    return <LocalAccess>{children}</LocalAccess>;
  }
  return <StandardAuth>{children}</StandardAuth>;
};

function LocalAccess({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const destination = authDestination(new URLSearchParams(search).get("returnTo"));
  const entry = /^\/(signin|signup|auth\/callback)\/?$/.test(pathname);
  const target = entry ? (destination === "/" ? "/dashboard" : destination) : pathname;
  const workspace = /^\/(super-admin|admin)(\/|$)/.test(target) ? "admin" : "shop";
  return <PreviewSession key={workspace} workspace={workspace} redirectTo={entry ? target : undefined}>
    {children}
  </PreviewSession>;
}

function PreviewSession({ workspace, redirectTo, children }: {
  workspace: string; redirectTo?: string; children: ReactNode;
}) {
  type Session = { user: AuthUser; token: string };
  const [state, setState] = useState<Session | "loading" | "offline" | "paused" | "normal">("loading");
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
  if (state === "paused" || state === "offline") return (
    <main className="mx-auto max-w-lg space-y-4 p-8 text-center">
      <p>{state === "paused" ? "Local preview closed." : "Could not open the local preview. Check the preview API."}</p>
      <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={reopen}>
        {state === "paused" ? "Reopen preview" : "Retry"}
      </button>
    </main>
  );
  function close() {
    setPreviewToken(null);
    window.dispatchEvent(new Event("account-signout"));
    setState("paused");
  }
  return <AuthContext.Provider value={{
    ...state, isAdmin: state.user.role === "admin", loading: false, sessionExpired: false,
    logout: close, login: async () => reopen(), register: async () => reopen(),
    loginWithGoogle: reopen, handleGoogleCallback: async () => false,
  }}>{redirectTo ? <Navigate replace to={redirectTo}/> : children}</AuthContext.Provider>;
}

function StandardAuth({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const clearSession = useCallback((expired: boolean) => {
    sessionStorage.removeItem("store-checkout-sign-in");
    window.dispatchEvent(new Event("account-signout"));
    takeGoogleDestination();
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("admin_access");
    setSessionExpired(expired);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const expired = () => {
      if ((location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/super-admin"))) clearSession(true);
    };
    // Another tab may have signed out or switched to a different store owner.
    const sync = (event: StorageEvent) => {
      if ((event.key === "token" || event.key === null) && (location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/super-admin"))) {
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
    const savedToken = customHost ? null : localStorage.getItem("token");
    if (!savedToken) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    fetch(apiEndpoint("/auth/me"), {
      headers: { Authorization: `Bearer ${savedToken}` },
      signal: controller.signal,
    }).then(async (res) => {
      if (controller.signal.aborted || localStorage.getItem("token") !== savedToken) return;
      if (res.status === 401) {
        if ((location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/super-admin"))) clearSession(true);
        else {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
        }
        return;
      }
      if (!res.ok) throw new Error("Account temporarily unavailable");
      const account = await res.json();
      if (!controller.signal.aborted && localStorage.getItem("token") === savedToken) {
        setUser(account);
        setToken(savedToken);
      }
    }).catch(() => {
      if (!controller.signal.aborted && localStorage.getItem("token") === savedToken &&
          (location.pathname.startsWith("/dashboard") || location.pathname.startsWith("/super-admin"))) setRestoreFailed(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [attempt, clearSession]);

  const saveSession = (t: string, u: AuthUser) => {
    setSessionExpired(false);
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

  if (restoreFailed) return (
    <main className="mx-auto max-w-lg space-y-4 p-8 text-center">
      <p role="alert">We couldn’t check your seller session. Check your connection and try again.</p>
      <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 text-white"
        onClick={() => { setRestoreFailed(false); setLoading(true); setAttempt(value => value + 1); }}>
        Retry
      </button>
    </main>
  );

  const isAdmin = user?.role === "admin";

  return (
    <AuthContext.Provider value={{ 
      user, token, loading, sessionExpired, login, register, logout,
      loginWithGoogle, handleGoogleCallback,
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
