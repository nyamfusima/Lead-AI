import { useLocation, Link, Navigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Glow } from "@/components/ui/glow";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowLeft, Bot } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const { session, loading } = useAuth();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  // Self-heal: a signed-in user who lands here — e.g. a post-login redirect
  // that resolved to a non-route — is sent to their dashboard, not a dead end.
  if (!loading && session) return <Navigate to="/dashboard" replace />;

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      <div className="pointer-events-none absolute inset-0 z-0 bg-grid mask-radial-faded opacity-70" />
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Glow variant="center" className="opacity-60" />
      </div>

      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
          <Bot className="h-6 w-6" />
        </div>

        <h1 className="bg-gradient-to-b from-foreground via-foreground/90 to-muted-foreground bg-clip-text text-7xl font-bold tracking-tight text-transparent sm:text-8xl">
          404
        </h1>
        <p className="mt-4 max-w-md text-lg font-medium text-muted-foreground">
          We couldn't find that page. It may have been moved or never existed.
        </p>

        <Link to="/" className="mt-8">
          <Button variant="gradient" size="lg">
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
