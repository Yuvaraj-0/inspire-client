import GoogleSignIn from "@/components/GoogleSignIn";
import { sellerApp } from "@/lib/sellerApp";
import { useQuery } from "@tanstack/react-query";
import { request } from "@/services/api";
import { useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { authDestination, authPage, platformDestination } from "@/lib/authDestination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Eye, EyeOff, LogIn } from "lucide-react";

export default function SignInPage() {
  const { login, loginWithGoogle, sessionExpired, openLocalPreview, user } = useAuth();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const destination = authDestination(params.get("returnTo") ?? (import.meta.env.MODE === "storefront" ? "/dashboard" : null));
  const platform = platformDestination(destination);
  const wrongAccount = platform && user && state?.adminReason === "wrong-account";
  const refreshAdmin = platform && (sessionExpired || state?.adminReason === "expired");
  const storeHome = destination.startsWith("/s/") ? destination.split("/").slice(0,3).join("/") : "";
  const account = !!storeHome && !destination.endsWith("/checkout");
  const emailAccess = useQuery({queryKey:["emailAccess"],queryFn:()=>request<{available:boolean}>("/auth/email/config"),retry:false});
  const [email, setEmail] = useState(() => refreshAdmin ? user?.email || "" : "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError,setLoginError]=useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!email.trim() || !password) {
      toast({ title: "Please fill all fields", variant: "destructive" });
      return;
    }
    setLoginError("");
    setLoading(true);
    try {
      await login(email.trim(), password);
      if (destination === "/") toast({ title: "Welcome back!" });
      navigate(destination, { replace: true });
    } catch (err) {
      setLoginError(platform && (err instanceof TypeError || err instanceof SyntaxError)
        ? "We couldn’t reach the sign-in service. Wait a moment and try again."
        : err instanceof Error ? err.message : "Login failed");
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
            <CardTitle className="font-heading text-xl">{platform ? "Super admin sign in" : "Sign In"}</CardTitle>
          </CardHeader>
          <CardContent>
            {platform && (
              <p role={wrongAccount || refreshAdmin ? "alert" : undefined}
                className="mb-4 rounded-lg bg-secondary p-3 text-sm leading-relaxed text-secondary-foreground">
                {wrongAccount
                  ? "The current account doesn’t have admin access. Sign in with your administrator email and password."
                  : refreshAdmin
                    ? "Your admin session expired. Sign in again to return to the same page."
                    : "Use the email and password for your TechVStore administrator account."}
              </p>
            )}
            {sessionExpired && destination.startsWith("/dashboard") && (
              <p role="alert" className="mb-4 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">
                Your session expired. Sign in again to return to your dashboard.
              </p>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="signin-email" className="text-sm font-body font-medium text-foreground">Email</label>
                <Input
                  id="signin-email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete={platform ? "username" : "email"}
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="signin-password" className="text-sm font-body font-medium text-foreground">Password</label>
                <div className="relative">
                  <Input
                    id="signin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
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

            {import.meta.env.DEV && openLocalPreview && (
              <Button type="button" variant="outline" className="mt-3 w-full" disabled={loading} onClick={openLocalPreview}>
                Continue with local preview
              </Button>
            )}

            <GoogleSignIn
              staff={platform}
              disabled={loading}
              onContinue={() => { if (!sellerApp) setLoading(true); loginWithGoogle(destination); }}
            />

            <div className="mt-6 text-center">
              {platform ? (
                <Link to="/dashboard" className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                  {user ? "Return to seller dashboard" : "Seller sign in"}
                </Link>
              ) : <p className="text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Link to={authPage("/signup", destination)} className="text-primary font-medium hover:underline underline-offset-4">
                  Sign Up
                </Link>
              </p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
