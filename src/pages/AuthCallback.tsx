import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";

export default function AuthCallback() {
  const { handleGoogleCallback } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Wait a tick for URL params to be available
    const timer = setTimeout(() => {
      console.log("✅ AuthCallback running");
      console.log("🔍 Full URL:", window.location.href);

      const params = new URLSearchParams(window.location.search);
      const token = params.get("token");
      const userStr = params.get("user");
      const error = params.get("error");

      console.log("token:", token);
      console.log("userStr:", userStr);
      console.log("error:", error);

      if (error) {
        toast({ title: "Google login failed", variant: "destructive" });
        navigate("/signin");
        return;
      }

      if (!token || !userStr) {
        console.error("❌ No token or user in URL");
        toast({ title: "Google login failed", variant: "destructive" });
        navigate("/signin");
        return;
      }

      const success = handleGoogleCallback();
      console.log("success:", success);

      if (success) {
        toast({ title: "Welcome!" });
        navigate("/");
      } else {
        toast({ title: "Google login failed", variant: "destructive" });
        navigate("/signin");
      }
    }, 100); // ← small delay

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <span className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-muted-foreground text-sm">Logging you in...</p>
      </div>
    </div>
  );
}