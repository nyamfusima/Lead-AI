import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BorderBeam } from "@/components/ui/border-beam";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  getReferralStats,
  getReferrals,
  referralLink,
  shareLinks,
  maskEmail,
  REFERRER_REWARD,
  type ReferralStats,
  type ReferralRow,
} from "@/lib/referral";
import { describeSupabaseError } from "@/lib/supabaseError";
import {
  Bot,
  Gift,
  Copy,
  Check,
  Users,
  Clock,
  CircleCheck,
  Wallet,
  Mail,
  MessageCircle,
  ArrowLeft,
  AlertTriangle,
  Share2,
} from "lucide-react";

function XIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.66l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

// ── stat card (matches the dashboard's visual language) ────────────────────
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
        <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </CardTitle>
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

const Referrals = () => {
  const { toast } = useToast();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [rows, setRows] = useState<ReferralRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, r] = await Promise.all([getReferralStats(), getReferrals()]);
      setStats(s);
      setRows(r);
    } catch (err) {
      console.error("Referrals load failed:", err);
      setError(describeSupabaseError(err, "Couldn't load your referrals. Please try again."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const code = stats?.code ?? null;
  const link = code ? referralLink(code) : "";
  const share = code ? shareLinks(code) : null;

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast({ description: "Referral link copied" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ description: "Couldn't copy. Select the link and copy manually.", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Bot className="h-4 w-4" />
          </div>
          <div className="leading-none">
            <p className="text-sm font-bold">AutoReach</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Referrals</p>
          </div>
          <Button asChild variant="ghost" size="sm" className="ml-auto gap-1.5 text-xs text-muted-foreground">
            <Link to="/dashboard">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-10">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
          {/* Heading */}
          <div className="mb-8">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand">
              <Gift className="h-3.5 w-3.5" />
              Invite &amp; earn
            </div>
            <h1 className="bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
              Refer friends, earn R{REFERRER_REWARD} each
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              You earn <span className="font-semibold text-foreground">R{REFERRER_REWARD} account credit</span> every
              time someone you invite upgrades. They get{" "}
              <span className="font-semibold text-foreground">20% off</span> their first payment and a{" "}
              <span className="font-semibold text-foreground">14 day extended trial</span>.
            </p>
          </div>

          {error && (
            <Card className="mb-6 border-destructive/30 bg-destructive/5">
              <CardContent className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2 text-sm text-destructive">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                <Button size="sm" variant="outline" onClick={load}>
                  Try again
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Stat cards */}
          <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {loading || !stats ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
            ) : (
              <>
                <StatCard
                  label="Total referrals"
                  value={stats.total}
                  sub={`${stats.clicks} link click${stats.clicks === 1 ? "" : "s"}`}
                  icon={Users}
                  beam={{ colorFrom: "#0080ff", colorTo: "#66b3ff" }}
                />
                <StatCard label="Pending" value={stats.pending} sub="signed up, not yet converted" icon={Clock} />
                <StatCard
                  label="Converted"
                  value={stats.converted}
                  sub="upgraded to a paid plan"
                  icon={CircleCheck}
                  beam={{ colorFrom: "#16a34a", colorTo: "#4ade80" }}
                />
                <StatCard
                  label="Credit earned"
                  value={`R${stats.credits.toFixed(0)}`}
                  sub="balance (applied at checkout)"
                  icon={Wallet}
                  beam={{ colorFrom: "#f59e0b", colorTo: "#ef4444" }}
                />
              </>
            )}
          </div>

          {/* Share card */}
          <Card className="mb-8 overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Share2 className="h-4 w-4 text-brand" />
                Your referral link
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading || !code ? (
                <Skeleton className="h-11 w-full rounded-md" />
              ) : (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input readOnly value={link} className="h-11 font-mono text-sm" onFocus={(e) => e.target.select()} />
                    <Button variant="gradient" className="h-11 shrink-0 gap-2" onClick={copyLink}>
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied ? "Copied" : "Copy link"}
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm" className="gap-2">
                      <a href={share!.whatsapp} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-4 w-4 text-[#25D366]" />
                        WhatsApp
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm" className="gap-2">
                      <a href={share!.email} target="_blank" rel="noopener noreferrer">
                        <Mail className="h-4 w-4" />
                        Email
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm" className="gap-2">
                      <a href={share!.x} target="_blank" rel="noopener noreferrer">
                        <XIcon className="h-3.5 w-3.5" />
                        Post on X
                      </a>
                    </Button>
                    <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      Your code:
                      <Badge variant="secondary" className="font-mono tracking-widest">
                        {code}
                      </Badge>
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Referral table */}
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Your referrals</h2>
            {!loading && rows.length > 0 && (
              <p className="text-sm text-muted-foreground">{rows.length} total</p>
            )}
          </div>

          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <Card className="py-16 text-center">
              <Gift className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No referrals yet.</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                Share your link above. Every friend who signs up and upgrades earns you R{REFERRER_REWARD}.
              </p>
              {code && (
                <Button variant="gradient" size="sm" className="mt-4 gap-2" onClick={copyLink}>
                  <Copy className="h-3.5 w-3.5" />
                  Copy your link
                </Button>
              )}
            </Card>
          ) : (
            <>
              {/* Mobile: stacked */}
              <div className="space-y-2 md:hidden">
                {rows.map((r) => (
                  <Card key={r.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{maskEmail(r.referred_email)}</p>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{new Date(r.signed_up_at).toLocaleDateString()}</span>
                      <span className="font-medium text-foreground">
                        {r.status === "converted" ? `+R${Number(r.credit_amount).toFixed(0)}` : ""}
                      </span>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Desktop: table */}
              <Card className="hidden overflow-hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="font-semibold">Referred</TableHead>
                      <TableHead className="font-semibold">Status</TableHead>
                      <TableHead className="font-semibold">Signed up</TableHead>
                      <TableHead className="text-right font-semibold">Credit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r, i) => (
                      <motion.tr
                        key={r.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: i * 0.04 }}
                        className="border-b transition-colors hover:bg-muted/30"
                      >
                        <TableCell className="py-3 font-medium">{maskEmail(r.referred_email)}</TableCell>
                        <TableCell className="py-3">
                          <StatusBadge status={r.status} />
                        </TableCell>
                        <TableCell className="py-3 text-sm text-muted-foreground">
                          {new Date(r.signed_up_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="py-3 text-right text-sm font-medium">
                          {r.status === "converted" ? `+R${Number(r.credit_amount).toFixed(0)}` : ""}
                        </TableCell>
                      </motion.tr>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </>
          )}
        </motion.div>
      </main>
    </div>
  );
};

function StatusBadge({ status }: { status: string }) {
  if (status === "converted") {
    return (
      <Badge className="gap-1 border-success/20 bg-success/10 text-success hover:bg-success/20">
        <CircleCheck className="h-3 w-3" />
        Converted
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground">
      <Clock className="h-3 w-3" />
      Pending
    </Badge>
  );
}

export default Referrals;
