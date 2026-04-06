import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface AuthUser {
  id: string;
  email: string;
  role: "admin" | "user";
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loginWithGoogle: () => void;        // ← ADD THIS
  handleGoogleCallback: () => boolean;   // ← ADD THIS
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const API_BASE = import.meta.env.VITE_BASE_URL || "http://localhost:3001";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
     console.log("✅ AuthCallback mounted");
    console.log("🔍 Full URL:", window.location.href);  // ← MOST IMPORTANT

    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    const token = params.get("token");
    const userStr = params.get("user");

    console.log("error:", error);
    console.log("token:", token);
    console.log("userStr:", userStr);
    const savedToken = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const saveSession = (t: string, u: AuthUser) => {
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
      body: JSON.stringify({ email, password, role: "user" }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: "Registration failed" }));
      throw new Error(data.error || "Registration failed");
    }
    const data = await res.json();
    saveSession(data.token, data.user);
  };

  // ← NEW: Redirects browser to Google login
  const loginWithGoogle = () => {
    window.location.href = `${API_BASE}/auth/google`;
  };

  // ← NEW: Called by /auth/callback page to extract token from URL
 const handleGoogleCallback = () => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const userStr = params.get("user");

  console.log("token:", token);      // ← add this
  console.log("userStr:", userStr);  // ← add this

  if (token && userStr) {
    try {
      const user = JSON.parse(decodeURIComponent(userStr)); // ← decodeURIComponent is critical
      saveSession(token, user);
      return true;
    } catch (err) {
      console.error("Failed to parse user:", err); // ← catches JSON parse error
      return false;
    }
  }
  return false;
};

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("admin_access");
    setToken(null);
    setUser(null);
  };

  const isAdmin = user?.role === "admin";

  return (
    <AuthContext.Provider value={{ 
      user, token, loading, login, register, logout, 
      loginWithGoogle, handleGoogleCallback,  // ← ADD
      isAdmin 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};