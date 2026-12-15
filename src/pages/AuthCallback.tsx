import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { authPage, takeGoogleDestination } from "@/lib/authDestination";
import { toast } from "@/hooks/use-toast";

export default function AuthCallback() {
  const { handleGoogleCallback } = useAuth();
  const navigate = useNavigate();

  const handled = useRef(false);
  useEffect(() => {
    if (handled.current) return;
    handled.current = true;
    const destination = takeGoogleDestination();
    handleGoogleCallback().then((success) => {
      if (success) {
        navigate(destination, { replace: true });
      } else {
        toast({ title: "Google sign-in failed. Please try again.", variant: "destructive" });
        navigate(authPage("/signin", destination), { replace: true });
      }
    });
  }, [handleGoogleCallback, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <span className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        <p className="text-muted-foreground text-sm">Logging you in...</p>
      </div>
    </div>
  );
}