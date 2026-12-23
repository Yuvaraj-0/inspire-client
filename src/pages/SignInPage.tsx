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
  const providers = useQuery({ queryKey:["providers"], queryFn:()=>request<{google:boolean}>("/auth/providers") });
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
              {/* Google SVG icon */}
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Continue with Google
            </Button></>}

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
