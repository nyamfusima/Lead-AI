import { money } from "@/lib/currency";
import { Logo } from "@/components/brand/Logo";
import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Glow } from "@/components/ui/glow";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  applyAffiliate,
  affiliateLink,
  affiliateDashboardLink,
  AFFILIATE_RATE,
  AFFILIATE_BONUS,
  type AffiliateApplyResult,
} from "@/lib/affiliate";
import {
  Loader2,
  Mail,
  User as UserIcon,
  ArrowLeft,
  Handshake,
  Percent,
  Gift,
  Clock,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";

const PLATFORMS = [
  "Instagram",
  "YouTube",
  "TikTok",
  "X / Twitter",
  "Facebook",
  "LinkedIn",
  "Newsletter / Email list",
  "Blog / Website",
  "WhatsApp / Telegram",
  "Other",
];

const perks = [
  { icon: Percent, label: `${AFFILIATE_RATE}% recurring commission`, sub: "for the lifetime of every customer you refer" },
  { icon: Gift, label: `${money(AFFILIATE_BONUS)} bonus per sale`, sub: "on top of your recurring commission" },
  { icon: Clock, label: "90 day cookie window", sub: "you get credit even if they sign up later" },
];

const Affiliates = () => {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [platform, setPlatform] = useState("");
  const [audienceSize, setAudienceSize] = useState("");
  const [promotionPlan, setPromotionPlan] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AffiliateApplyResult | null>(null);
  const [copied, setCopied] = useState<"link" | "dash" | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await applyAffiliate({ name, email, platform, audienceSize, promotionPlan });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't submit your application. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async (text: string, which: "link" | "dash") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      toast({ description: "Copied to clipboard" });
      setTimeout(() => setCopied(null), 1800);
    } catch {
      toast({ description: "Couldn't copy. Select and copy manually.", variant: "destructive" });
    }
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10"
    >
      <div className="pointer-events-none absolute inset-0 z-0 bg-grid mask-radial-faded opacity-70" />
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <Glow variant="center" className="opacity-60" />
      </div>

      <div className="relative z-10 w-full max-w-lg">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/" aria-label="AutoReach home" className="mb-5"><Logo height={32} /></Link>
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Handshake className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Become an AutoReach affiliate</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Promote AutoReach to your audience and earn recurring income on every customer you send our way.
          </p>
        </div>

        {result ? (
          <SuccessCard
            result={result}
            copied={copied}
            onCopy={copy}
          />
        ) : (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <Card className="mb-4 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
              {perks.map(({ icon: Icon, label, sub }) => (
                <div key={label} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold leading-tight">{label}</p>
                    <p className="text-[11px] leading-tight text-muted-foreground">{sub}</p>
                  </div>
                </div>
              ))}
            </Card>

            <Card className="p-6 shadow-xl sm:p-7">
              {error && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="aff-name" className="text-sm">Name</Label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input id="aff-name" required value={name} onChange={(e) => setName(e.target.value)}
                        placeholder="Jane Doe" className="h-11 pl-9" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aff-email" className="text-sm">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input id="aff-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com" className="h-11 pl-9" />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-sm">Main platform</Label>
                    <Select value={platform} onValueChange={setPlatform}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="Where you'll promote" />
                      </SelectTrigger>
                      <SelectContent>
                        {PLATFORMS.map((p) => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aff-audience" className="text-sm">Audience size</Label>
                    <Input id="aff-audience" value={audienceSize} onChange={(e) => setAudienceSize(e.target.value)}
                      placeholder="e.g. 12k followers" className="h-11" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="aff-plan" className="text-sm">
                    How will you promote AutoReach? <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Textarea id="aff-plan" value={promotionPlan} onChange={(e) => setPromotionPlan(e.target.value)}
                    placeholder="Tell us about your audience and how you'd share AutoReach…" rows={3} />
                </div>

                <Button type="submit" variant="gradient" className="h-11 w-full" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Apply to join
                </Button>
              </form>
            </Card>
          </motion.div>
        )}

        <div className="mt-6 flex items-center justify-center gap-4 text-sm text-muted-foreground">
          <Link to="/" className="inline-flex items-center gap-1.5 hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <span className="text-border">·</span>
          <Link to="/affiliates/dashboard" className="hover:text-foreground">
            Affiliate dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};

function SuccessCard({
  result,
  copied,
  onCopy,
}: {
  result: AffiliateApplyResult;
  copied: "link" | "dash" | null;
  onCopy: (text: string, which: "link" | "dash") => void;
}) {
  const link = affiliateLink(result.code);
  const dash = affiliateDashboardLink(result.dashboard_token);

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <Card className="p-6 shadow-xl sm:p-7">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10 text-success">
            <Check className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold">{result.existing ? "Welcome back!" : "You're in. Application received"}</h2>
            <p className="text-xs text-muted-foreground">
              Your account is pending review. You can start sharing your link right away. Commissions accrue once approved.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <LinkRow
            label="Your affiliate link"
            value={link}
            copied={copied === "link"}
            onCopy={() => onCopy(link, "link")}
          />
          <div>
            <LinkRow
              label="Your private dashboard"
              value={dash}
              copied={copied === "dash"}
              onCopy={() => onCopy(dash, "dash")}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              🔖 Bookmark this. It's the only way back to your stats (no login required).
            </p>
          </div>
        </div>

        <Button asChild variant="gradient" className="mt-6 h-11 w-full gap-2">
          <Link to={`/affiliates/dashboard/${result.dashboard_token}`}>
            Open my dashboard
            <ExternalLink className="h-4 w-4" />
          </Link>
        </Button>
      </Card>
    </motion.div>
  );
}

function LinkRow({
  label,
  value,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex gap-2">
        <Input readOnly value={value} className="h-10 font-mono text-xs" onFocus={(e) => e.target.select()} />
        <Button variant="outline" size="icon" className="h-10 w-10 shrink-0" onClick={onCopy} title="Copy">
          {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}

export default Affiliates;
