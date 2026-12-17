import { useEffect, useState } from "react";
import { money } from "@/lib/currency";
import { REFERRER_REWARD } from "@/lib/referral";
import { Link } from "react-router-dom";
import { Gift, Copy, Check, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { referralLink } from "@/lib/referral";
import { cn } from "@/lib/utils";

/**
 * Compact "Invite & earn" widget for the dashboard sidebar.
 * Fetches the signed-in user's referral code and offers a one-tap copy of
 * their link, plus a jump to the full /referrals dashboard.
 */
const ReferralWidget = ({ className }: { className?: string }) => {
  const { toast } = useToast();
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from("referral_codes")
      .select("code")
      .maybeSingle()
      .then(({ data }) => {
        if (active) setCode(data?.code ?? null);
      });
    return () => {
      active = false;
    };
  }, []);

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(referralLink(code));
      setCopied(true);
      toast({ description: "Referral link copied" });
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast({ description: "Couldn't copy. Long press the link instead.", variant: "destructive" });
    }
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-brand/20 bg-gradient-to-b from-brand/5 to-transparent p-3",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Gift className="h-3.5 w-3.5" />
        </span>
        <div className="leading-tight">
          <p className="text-xs font-semibold">Invite &amp; earn {money(REFERRER_REWARD)}</p>
          <p className="text-[10px] text-muted-foreground">per signup that converts</p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5">
        <button
          onClick={copy}
          disabled={!code}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5 text-[11px] font-medium transition-colors hover:bg-muted disabled:opacity-50"
        >
          {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy link"}
        </button>
        <Link
          to="/referrals"
          className="flex items-center justify-center rounded-md bg-primary px-2 py-1.5 text-primary-foreground transition-colors hover:bg-primary/90"
          title="Open referrals"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
};

export default ReferralWidget;
