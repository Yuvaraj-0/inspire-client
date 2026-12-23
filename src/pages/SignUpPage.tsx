import { useQuery } from "@tanstack/react-query";
import { request } from "@/services/api";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { authDestination, authPage } from "@/lib/authDestination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Eye, EyeOff, UserPlus } from "lucide-react";

export default function SignUpPage() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = authDestination(params.get("returnTo") ?? (import.meta.env.MODE === "storefront" ? "/dashboard" : null));
  const storeHome = destination.startsWith("/s/") ? destination.split("/").slice(0,3).join("/") : "";
  const account = !!storeHome && !destination.endsWith("/checkout");
  const providers = useQuery({ queryKey:["providers"], queryFn:()=>request<{google:boolean}>("/auth/providers") });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !confirmPassword) {
      toast({ title: "Please fill all fields", variant: "destructive" });
      return;
    }
    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      await register(email, password);
      toast({ title: "Account created successfully!" });
      navigate(destination, { replace: true });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Registration failed", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-6 duration-700">
        <Link to={account ? storeHome : destination.startsWith("/s/") ? destination : "/"} className="block text-center mb-8">
          <h1 className="font-heading text-3xl font-bold text-foreground tracking-tight">
            {account ? "← Continue browsing" : destination.startsWith("/s/") ? "← Back to checkout" :
              <span className="inline-flex items-center gap-2"><img src="/techvstore.svg" width="38" height="38" alt="" />TechVStore</span>}
          </h1>
          <p className="text-sm text-muted-foreground font-body mt-1">
            Create your account
          </p>
        </Link>

        <Card className="border border-border shadow-lg">
          <CardHeader className="text-center pb-2">
            <CardTitle className="font-heading text-xl">Sign Up</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-body font-medium text-foreground">Email</label>
                <Input
                  id="signup-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="font-body"
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-body font-medium text-foreground">Password</label>
                <div className="relative">
                  <Input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="font-body pr-10"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground font-body">
                  Must be at least 6 characters
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-body font-medium text-foreground">Confirm Password</label>
                <Input
                  id="signup-confirm-password"
                  type="password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="font-body"
                  autoComplete="new-password"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full gap-2 font-body tracking-wide"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Creating account...
                  </span>
                ) : (
                  <><UserPlus className="w-4 h-4" /> Sign Up</>
                )}
              </Button>
            </form>

            {providers.data?.google && <>
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">or</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full gap-3"
              disabled={loading}
              onClick={() => { setLoading(true); loginWithGoogle(destination); }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </Button></>}

            {import.meta.env.MODE === "storefront" && <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
              Read our <a className="underline" href="/terms">terms</a> and <a className="underline" href="/privacy">privacy policy</a>.
              {!destination.startsWith("/s/") && <> Opening a store? See the <a className="underline" href="/seller-agreement">seller agreement</a>.</>}
            </p>}
            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground font-body">
                Already have an account?{" "}
                <Link to={authPage("/signin", destination)} className="text-primary font-medium hover:underline underline-offset-4">
                  Sign In
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
