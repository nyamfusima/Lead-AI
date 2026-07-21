import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BorderBeam } from "@/components/ui/border-beam";
import { useToast } from "@/hooks/use-toast";
import {
  getAffiliateDashboard,
  affiliateLink,
  AFFILIATE_RATE,
  AFFILIATE_BONUS,
  type AffiliateDashboard as AffiliateDashboardData,
} from "@/lib/affiliate";
import { describeSupabaseError } from "@/lib/supabaseError";
import {
  Bot,
  Handshake,
  MousePointerClick,
  Users,
  CircleCheck,
  Wallet,
  Copy,
  Check,
  AlertTriangle,
  Clock,
  XCircle,
  ArrowRight,
} from "lucide-react";

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  beam,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  beam?: { colorFrom: string; colorTo: string };
}) {
  return (
    <Card className="relative overflow-hidden transition-shadow hover:shadow-lg hover:shadow-brand/5">
      {beam && <BorderBeam size={160} duration={12} colorFrom={beam.colorFrom} colorTo={beam.colorTo} />}
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</CardTitle>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
          <Icon className="h-4 w-4" />
        </span>
      </CardHeader>
      <CardContent>
        <p className="bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-3xl font-bold text-transparent sm:text-4xl">
          {value}
        </p>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: AffiliateDashboardData["status"] }) {
  if (status === "approved")
    return (
      <Badge className="gap-1 border-success/20 bg-success/10 text-success hover:bg-success/20">
        <CircleCheck className="h-3 w-3" /> Approved
      </Badge>
    );
  if (status === "rejected")
    return (
      <Badge variant="outline" className="gap-1 border-destructive/30 text-destructive">
        <XCircle className="h-3 w-3" /> Not approved
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground">
      <Clock className="h-3 w-3" /> Pending review
    </Badge>
  );
}

const AffiliateDashboard = () => {
  const { token } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState<AffiliateDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const d = await getAffiliateDashboard(token);
      if (!d) setNotFound(true);
      else setData(d);
    } catch (err) {
      console.error("Affiliate dashboard load failed:", err);
      setError(describeSupabaseError(err, "Couldn't load your dashboard. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const link = data ? affiliateLink(data.code) : "";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast({ description: "Affiliate link copied" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ description: "Couldn't copy. Select and copy manually.", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Bot className="h-4 w-4" />
          </div>
          <div className="leading-none">
            <p className="text-sm font-bold">AutoReach</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Affiliate</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-10">
        {/* No token → prompt for the access link */}
        {!token ? (
          <Card className="mx-auto max-w-md py-14 text-center">
            <Handshake className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-medium">Open your private dashboard link</p>
            <p className="mx-auto mt-1 max-w-xs px-4 text-xs text-muted-foreground">
              Use the dashboard link you received when you applied. Don't have one yet?
            </p>
            <Button asChild variant="gradient" size="sm" className="mt-4 gap-2">
              <Link to="/affiliates">
                Apply to become an affiliate
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </Card>
        ) : notFound ? (
          <Card className="mx-auto max-w-md py-14 text-center">
            <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-medium">Dashboard not found</p>
            <p className="mx-auto mt-1 max-w-xs px-4 text-xs text-muted-foreground">
              This access link doesn't match any affiliate. Check the link, or apply to join.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link to="/affiliates">Apply to become an affiliate</Link>
            </Button>
          </Card>
        ) : (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 className="bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl break-words">
                  {data ? `Welcome${data.name ? `, ${data.name}` : ""}` : "Your affiliate dashboard"}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {AFFILIATE_RATE}% recurring commission + R{AFFILIATE_BONUS} per sale · 90 day cookie
                </p>
              </div>
              {data && <StatusBadge status={data.status} />}
            </div>

            {error && (
              <Card className="mb-6 border-destructive/30 bg-destructive/5">
                <CardContent className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-2 text-sm text-destructive">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  <Button size="sm" variant="outline" onClick={load}>Try again</Button>
                </CardContent>
              </Card>
            )}

            {data && data.status === "pending" && (
              <Card className="mb-6 border-brand/20 bg-brand/5">
                <CardContent className="flex items-start gap-2 py-4 text-sm">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <span>
                    Your application is under review. You can share your link now. Clicks and signups are tracked, and
                    commissions start accruing as soon as you're approved.
                  </span>
                </CardContent>
              </Card>
            )}

            {/* Stats */}
            <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {loading || !data ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
              ) : (
                <>
                  <StatCard label="Clicks" value={data.clicks} sub="on your link" icon={MousePointerClick}
                    beam={{ colorFrom: "#0080ff", colorTo: "#66b3ff" }} />
                  <StatCard label="Signups" value={data.signups} sub="attributed to you" icon={Users} />
                  <StatCard label="Conversions" value={data.conversions} sub="upgraded to paid" icon={CircleCheck}
                    beam={{ colorFrom: "#16a34a", colorTo: "#4ade80" }} />
                  <StatCard label="Commission" value={`R${data.commissions.toFixed(2)}`} sub="accrued (balance)" icon={Wallet}
                    beam={{ colorFrom: "#f59e0b", colorTo: "#ef4444" }} />
                </>
              )}
            </div>

            {/* Link */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Your affiliate link</CardTitle>
              </CardHeader>
              <CardContent>
                {loading || !data ? (
                  <Skeleton className="h-11 w-full rounded-md" />
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input readOnly value={link} className="h-11 font-mono text-sm" onFocus={(e) => e.target.select()} />
                    <Button variant="gradient" className="h-11 shrink-0 gap-2" onClick={copy}>
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied ? "Copied" : "Copy link"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default AffiliateDashboard;
