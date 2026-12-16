import { customHost } from "@/lib/domain";
import { rememberGoogleDestination, takeGoogleDestination } from "@/lib/authDestination";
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
const API_BASE = import.meta.env.VITE_BASE_URL || "http://localhost:3001";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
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
    fetch(`${API_BASE}/auth/me`, {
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
    const res = await fetch(`${API_BASE}/auth/login`, {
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
    const res = await fetch(`${API_BASE}/auth/register`, {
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
    window.location.href = API_BASE + "/auth/google" + (import.meta.env.MODE === "storefront" ? "?site=storefront" : "");
  };

  const handleGoogleCallback = async () => {
    const params = new URLSearchParams(window.location.search);
    const callbackToken = new URLSearchParams(window.location.hash.slice(1)).get("token") || params.get("token");
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (!callbackToken || params.has("error")) return false;
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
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
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};