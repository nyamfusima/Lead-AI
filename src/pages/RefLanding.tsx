import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Glow } from "@/components/ui/glow";
import { captureReferralCode, trackReferralClick, REFERRED_DISCOUNT, REFERRED_TRIAL_DAYS } from "@/lib/referral";
import { Bot, Gift, Check, ArrowRight, Sparkles } from "lucide-react";

const perks = [
  { icon: Sparkles, title: `${REFERRED_DISCOUNT}% off your first payment`, sub: "applied automatically at checkout" },
  { icon: Gift, title: `${REFERRED_TRIAL_DAYS}-day extended free trial`, sub: "double the time to find your first clients" },
  { icon: Check, title: "Full access to AutoReach", sub: "lead search, cold-call scripts & WhatsApp outreach" },
];

const RefLanding = () => {
  const { code = "" } = useParams();
  const navigate = useNavigate();

  // First-touch: store the code in a cookie and log the click (best effort).
  useEffect(() => {
    if (!code) return;
    captureReferralCode(code);
    trackReferralClick(code);
  }, [code]);

  const claim = () => navigate(`/login?ref=${encodeURIComponent(code)}`);

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      <div className="pointer-events-none absolute inset-0 z-0 bg-grid mask-radial-faded opacity-70" />
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Glow variant="center" className="opacity-60" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 w-full max-w-md"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Bot className="h-6 w-6" />
          </div>
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand">
            <Gift className="h-3.5 w-3.5" />
            You've been invited to AutoReach
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Get {REFERRED_DISCOUNT}% off + a {REFERRED_TRIAL_DAYS}-day extended trial
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            AutoReach finds local businesses that need your services — with phone numbers, reviews and ready-to-send
            outreach. Your invite unlocks a welcome offer.
          </p>
        </div>

        <Card className="p-6 shadow-xl sm:p-7">
          <ul className="space-y-3">
            {perks.map(({ icon: Icon, title, sub }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-medium leading-tight">{title}</p>
                  <p className="text-xs text-muted-foreground">{sub}</p>
                </div>
              </li>
            ))}
          </ul>

          <Button variant="gradient" className="mt-6 h-11 w-full gap-2" onClick={claim}>
            Claim your offer
            <ArrowRight className="h-4 w-4" />
          </Button>

          {code && (
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Referral code applied: <span className="font-mono font-semibold text-foreground">{code.toUpperCase()}</span>
            </p>
          )}
        </Card>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default RefLanding;
