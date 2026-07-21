import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { adminListAffiliates, adminSetAffiliateStatus, type AdminAffiliate } from "@/lib/affiliate";
import { describeSupabaseError } from "@/lib/supabaseError";
import {
  Bot,
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  Check,
  X,
  Loader2,
  AlertTriangle,
  CircleCheck,
  Clock,
  XCircle,
} from "lucide-react";

function StatusBadge({ status }: { status: AdminAffiliate["status"] }) {
  if (status === "approved")
    return (
      <Badge className="gap-1 border-success/20 bg-success/10 text-success hover:bg-success/20">
        <CircleCheck className="h-3 w-3" /> Approved
      </Badge>
    );
  if (status === "rejected")
    return (
      <Badge variant="outline" className="gap-1 border-destructive/30 text-destructive">
        <XCircle className="h-3 w-3" /> Rejected
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground">
      <Clock className="h-3 w-3" /> Pending
    </Badge>
  );
}

const AdminAffiliates = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [rows, setRows] = useState<AdminAffiliate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await adminListAffiliates();
      setRows(list);
    } catch (err) {
      console.error("Admin affiliates load failed:", err);
      setError(describeSupabaseError(err, "Couldn't load affiliates."));
    } finally {
      setLoading(false);
    }
  }, []);

  // Gate on the profile's is_admin flag (RLS lets a user read their own row).
  useEffect(() => {
    let active = true;
    if (!user) return;
    supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const isAdmin = !!data?.is_admin;
        setAuthorized(isAdmin);
        if (isAdmin) load();
        else setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, load]);

  const setStatus = async (a: AdminAffiliate, status: "approved" | "rejected") => {
    setBusyId(a.id);
    try {
      await adminSetAffiliateStatus(a.id, status);
      setRows((prev) => prev.map((r) => (r.id === a.id ? { ...r, status } : r)));
      toast({ description: `${a.email} ${status}` });
    } catch (err) {
      toast({
        description: err instanceof Error ? err.message : "Couldn't update status",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const totalCommissions = rows.reduce((sum, r) => sum + r.commissions, 0);
  const approvedCount = rows.filter((r) => r.status === "approved").length;
  const pendingCount = rows.filter((r) => r.status === "pending").length;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
            <Bot className="h-4 w-4" />
          </div>
          <div className="leading-none">
            <p className="text-sm font-bold">AutoReach</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Admin · Affiliates</p>
          </div>
          <Button asChild variant="ghost" size="sm" className="ml-auto gap-1.5 text-xs text-muted-foreground">
            <Link to="/dashboard">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to dashboard
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-10">
        {authorized === null ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !authorized ? (
          <Card className="mx-auto max-w-md py-14 text-center">
            <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-medium">Admins only</p>
            <p className="mx-auto mt-1 max-w-xs px-4 text-xs text-muted-foreground">
              You don't have access to this page. If this is a mistake, ask an admin to enable it for your account.
            </p>
          </Card>
        ) : (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <div className="mb-8 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand" />
              <h1 className="text-2xl font-bold tracking-tight">Affiliate applications</h1>
            </div>

            {/* Summary */}
            <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <SummaryTile label="Affiliates" value={rows.length} />
              <SummaryTile label="Approved" value={approvedCount} />
              <SummaryTile label="Pending" value={pendingCount} />
              <SummaryTile label="Commissions" value={`R${totalCommissions.toFixed(2)}`} />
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

            {loading ? (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <Card className="py-16 text-center">
                <p className="text-sm text-muted-foreground">No affiliate applications yet.</p>
              </Card>
            ) : (
              <>
                {/* Mobile */}
                <div className="space-y-3 md:hidden">
                  {rows.map((a) => (
                    <Card key={a.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{a.name || "Anonymous"}</p>
                          <p className="truncate text-xs text-muted-foreground">{a.email}</p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{a.platform || "Not specified"}</span>
                        <span>{a.audience_size || "Not specified"}</span>
                        <span>{a.clicks} clicks · {a.signups} signups · {a.conversions} conv.</span>
                        <span className="font-medium text-foreground">R{a.commissions.toFixed(2)}</span>
                      </div>
                      <RowActions a={a} busy={busyId === a.id} onSet={setStatus} className="mt-3" />
                    </Card>
                  ))}
                </div>

                {/* Desktop */}
                <Card className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                        <TableHead className="font-semibold">Affiliate</TableHead>
                        <TableHead className="font-semibold">Platform</TableHead>
                        <TableHead className="font-semibold">Funnel</TableHead>
                        <TableHead className="font-semibold">Commission</TableHead>
                        <TableHead className="font-semibold">Status</TableHead>
                        <TableHead className="text-right font-semibold">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((a) => (
                        <TableRow key={a.id} className="border-b hover:bg-muted/30">
                          <TableCell className="py-3">
                            <p className="font-medium">{a.name || "Anonymous"}</p>
                            <p className="text-xs text-muted-foreground">{a.email}</p>
                          </TableCell>
                          <TableCell className="py-3 text-sm">
                            <p>{a.platform || "Not specified"}</p>
                            <p className="text-xs text-muted-foreground">{a.audience_size || "Not specified"}</p>
                          </TableCell>
                          <TableCell className="py-3 text-xs text-muted-foreground">
                            {a.clicks} clicks<br />
                            {a.signups} signups · {a.conversions} conv.
                          </TableCell>
                          <TableCell className="py-3 text-sm font-medium">R{a.commissions.toFixed(2)}</TableCell>
                          <TableCell className="py-3"><StatusBadge status={a.status} /></TableCell>
                          <TableCell className="py-3 text-right">
                            <RowActions a={a} busy={busyId === a.id} onSet={setStatus} className="justify-end" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              </>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
};

function SummaryTile({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </Card>
  );
}

function RowActions({
  a,
  busy,
  onSet,
  className,
}: {
  a: AdminAffiliate;
  busy: boolean;
  onSet: (a: AdminAffiliate, status: "approved" | "rejected") => void;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`}>
      {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      <Button
        size="sm"
        variant="outline"
        className="h-8 gap-1.5 border-success/40 text-success hover:bg-success/10"
        disabled={busy || a.status === "approved"}
        onClick={() => onSet(a, "approved")}
      >
        <Check className="h-3.5 w-3.5" />
        Approve
      </Button>
      <Button
        size="sm"
        variant="outline"
        className="h-8 gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
        disabled={busy || a.status === "rejected"}
        onClick={() => onSet(a, "rejected")}
      >
        <X className="h-3.5 w-3.5" />
        Reject
      </Button>
    </div>
  );
}

export default AdminAffiliates;
