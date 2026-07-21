import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Glow } from "@/components/ui/glow";
import { captureAffiliateCode, trackAffiliateClick } from "@/lib/affiliate";
import { Bot, Search, Phone, MessageCircle, ArrowRight } from "lucide-react";

const highlights = [
  { icon: Search, title: "Find local businesses that need you", sub: "search any industry + city, with live contact data" },
  { icon: Phone, title: "AI cold-call scripts", sub: "built from each lead's real Google reviews" },
  { icon: MessageCircle, title: "Ready-to-send WhatsApp outreach", sub: "personalised openers in one click" },
];

const AffiliateLanding = () => {
  const { code = "" } = useParams();
  const navigate = useNavigate();

  // First-touch: store the affiliate code (90-day) and log the click.
  useEffect(() => {
    if (!code) return;
    captureAffiliateCode(code);
    trackAffiliateClick(code);
  }, [code]);

  const start = () => navigate(`/login?aff=${encodeURIComponent(code)}`);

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
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Find your next clients on autopilot
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            AutoReach pulls up local businesses that need your services — with phone numbers, reviews and outreach ready
            to go. Start free.
          </p>
        </div>

        <Card className="p-6 shadow-xl sm:p-7">
          <ul className="space-y-3">
            {highlights.map(({ icon: Icon, title, sub }) => (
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

          <Button variant="gradient" className="mt-6 h-11 w-full gap-2" onClick={start}>
            Get started free
            <ArrowRight className="h-4 w-4" />
          </Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">7-day free trial · no credit card required</p>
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

export default AffiliateLanding;
