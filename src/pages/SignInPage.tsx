import GoogleSignIn from "@/components/GoogleSignIn";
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
import { Eye, EyeOff, LogIn } from "lucide-react";

export default function SignInPage() {
  const { login, loginWithGoogle, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = authDestination(params.get("returnTo") ?? (import.meta.env.MODE === "storefront" ? "/dashboard" : null));
  const storeHome = destination.startsWith("/s/") ? destination.split("/").slice(0,3).join("/") : "";
  const account = !!storeHome && !destination.endsWith("/checkout");
  const emailAccess = useQuery({queryKey:["emailAccess"],queryFn:()=>request<{available:boolean}>("/auth/email/config"),retry:false});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError,setLoginError]=useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({ title: "Please fill all fields", variant: "destructive" });
      return;
    }
    setLoginError("");
    setLoading(true);
    try {
      await login(email, password);
      if (destination === "/") toast({ title: "Welcome back!" });
      navigate(destination, { replace: true });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Login failed");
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
          <p className="text-sm text-muted-foreground font-body mt-1">{account ? "Access your store account" : destination.startsWith("/s/") ? "Your cart is saved. You can also check out as a guest." : "Welcome back"}</p>
        </Link>

        <Card className="border border-border shadow-lg">
          <CardHeader className="text-center pb-2">
            <CardTitle className="font-heading text-xl">Sign In</CardTitle>
          </CardHeader>
          <CardContent>
            {sessionExpired && destination.startsWith("/dashboard") && (
              <p role="alert" className="mb-4 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">
                Your session expired. Sign in again to return to your dashboard.
              </p>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-body font-medium text-foreground">Email</label>
                <Input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-body font-medium text-foreground">Password</label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError&&<p className="text-sm text-destructive" role="alert">{loginError}</p>}
              {emailAccess.data?.available && <Link className="block text-sm underline" to="/account-access">Reset password or verify email</Link>}
              <Button type="submit" disabled={loading} className="w-full gap-2">
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Signing in...
                  </span>
                ) : (
                  <><LogIn className="w-4 h-4" /> Sign In</>
                )}
              </Button>
            </form>

            <GoogleSignIn
              disabled={loading}
              onContinue={() => { setLoading(true); loginWithGoogle(destination); }}
            />

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Link to={authPage("/signup", destination)} className="text-primary font-medium hover:underline underline-offset-4">
                  Sign Up
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
