import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Landing spot for OAuth and email-confirmation redirects. Supabase's client
 * (detectSessionInUrl) reads the token out of the URL on load; this page waits
 * for the session to settle, then forwards to the dashboard — so the session
 * never lands on a protected route (or a stray path) mid-establishment.
 */
const AuthCallback = () => {
  const { session, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Supabase can return an error in the query or the hash fragment.
    const params = new URLSearchParams(
      window.location.search + window.location.hash.replace("#", "&"),
    );
    if (params.get("error")) {
      navigate("/login", { replace: true });
      return;
    }

    if (session) {
      navigate("/dashboard", { replace: true });
      return;
    }

    if (loading) return;

    // Session recovery done and still nothing — give the URL token a brief
    // moment to be exchanged, then fall back to the login page.
    const t = setTimeout(() => navigate("/login", { replace: true }), 2500);
    return () => clearTimeout(t);
  }, [session, loading, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Signing you in…</p>
      </div>
    </div>
  );
};

export default AuthCallback;
