import GoogleSignIn from "@/components/GoogleSignIn";
import { sellerApp } from "@/lib/sellerApp";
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

            <GoogleSignIn
              disabled={loading}
              onContinue={() => { if (!sellerApp) setLoading(true); loginWithGoogle(destination); }}
            />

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
