import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Glow } from "@/components/ui/glow";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { REFERRED_DISCOUNT, REFERRED_TRIAL_DAYS } from "@/lib/referral";
import { captureAttribution, getAttribution, type Attribution } from "@/lib/attribution";
import { Bot, Loader2, Mail, Lock, User as UserIcon, ArrowLeft, Gift } from "lucide-react";

type Mode = "signin" | "signup";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { session } = useAuth();
  const [searchParams] = useSearchParams();

  // An attribution code can arrive via ?ref= (referral) or ?aff= (affiliate),
  // or from an existing first-touch cookie (which always wins if present).
  const refParam = searchParams.get("ref");
  const affParam = searchParams.get("aff");

  // The winning (first-touch) attribution decides messaging + signup metadata.
  const [attribution] = useState<Attribution | null>(() => {
    const existing = getAttribution();
    if (existing) return existing;
    if (refParam) return { kind: "referral", code: refParam.toUpperCase() };
    if (affParam) return { kind: "affiliate", code: affParam.toUpperCase() };
    return null;
  });
  const showReferralOffer = attribution?.kind === "referral";

  // ?signup=1 (from the "Sign up" nav button) opens the sign-up form directly.
  const signupIntent = searchParams.get("signup") !== null;

  const [mode, setMode] = useState<Mode>(() => (attribution || signupIntent ? "signup" : "signin"));
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Persist the touch (first touch — never overwrites an earlier attribution).
  useEffect(() => {
    if (refParam) captureAttribution("referral", refParam);
    else if (affParam) captureAttribution("affiliate", affParam);
  }, [refParam, affParam]);

  // Already signed in → go straight to the dashboard.
  useEffect(() => {
    if (session) navigate("/dashboard", { replace: true });
  }, [session, navigate]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              ...(attribution
                ? {
                    attribution_kind: attribution.kind,
                    attribution_code: attribution.code,
                    // legacy field kept so referral attribution also works if
                    // only the 0002 migration is applied
                    ...(attribution.kind === "referral" ? { referral_code: attribution.code } : {}),
                  }
                : {}),
            },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) {
          navigate("/dashboard", { replace: true });
        } else {
          toast({
            title: "Check your email",
            description: "We sent you a confirmation link to finish creating your account.",
          });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      toast({
        title: mode === "signup" ? "Sign up failed" : "Sign in failed",
        description: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      toast({ title: "Google sign-in failed", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      <div className="pointer-events-none absolute inset-0 z-0 bg-grid mask-radial-faded opacity-70" />
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Glow variant="center" className="opacity-60" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Bot className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "signin"
              ? "Sign in to AutoReach to find your next clients."
              : "Start finding clients ready to buy your services."}
          </p>
        </div>

        <Card className="p-6 shadow-xl sm:p-8">
          {showReferralOffer && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-brand/20 bg-brand/5 p-3">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white">
                <Gift className="h-3.5 w-3.5" />
              </span>
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-foreground">
                  You're getting {REFERRED_DISCOUNT}% off + a {REFERRED_TRIAL_DAYS} day extended trial
                </p>
                <p className="text-muted-foreground">
                  Create your account to lock in your invite reward.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-sm">Full name</Label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe" className="h-11 pl-9" />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com" className="h-11 pl-9" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sm">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="password" type="password" required minLength={6} value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" className="h-11 pl-9" />
              </div>
            </div>

            <Button type="submit" variant="gradient" className="h-11 w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">or</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button variant="outline" className="h-11 w-full gap-2" onClick={handleGoogle}>
            <GoogleIcon className="h-4 w-4" />
            Continue with Google
          </Button>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            {mode === "signin" ? "Don't have an account? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="font-semibold text-brand hover:underline"
            >
              {mode === "signin" ? "Sign up" : "Sign in"}
            </button>
          </p>
        </Card>

        <div className="mt-6 text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
};

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

export default Login;
