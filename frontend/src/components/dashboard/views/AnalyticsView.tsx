import { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, Bookmark, Download, MessageCircle, Radar, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AreaChart, BarChart, DonutChart, Meter } from "@/components/ui/animated-charts";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/dashboard/primitives";
import { dailyBuckets, downloadCSV, type Workspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";

const PERIODS = [7, 30, 90] as const;
type Period = (typeof PERIODS)[number];
const PALETTE = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))", "hsl(220 14% 75%)"];

export function AnalyticsView({ ws, onFind }: { ws: Workspace; onFind: () => void }) {
  const [period, setPeriod] = useState<Period>(30);
  const since = Date.now() - period * 86400000;
  const inP = (iso: string) => new Date(iso).getTime() >= since;

  const searches = ws.history.filter((h) => inP(h.at));
  const ok = searches.filter((h) => h.status !== "failed");
  const failed = searches.length - ok.length;
  const saved = ws.saved.filter((l) => inP(l.savedAt));
  const outreach = ws.outreach.filter((e) => inP(e.at));
  const discovered = ok.reduce((s, h) => s + h.count, 0);
  const noSite = ok.reduce((s, h) => s + (h.noWebsite ?? 0), 0);

  // Weekly buckets for 90 days keep bars legible.
  const bucketDays = period === 90 ? 90 : period;
  const discDaily = dailyBuckets(ok, (h) => h.at, bucketDays, (h) => h.count);
  const noSiteDaily = dailyBuckets(ok, (h) => h.at, bucketDays, (h) => h.noWebsite ?? 0);
  const savedDaily = dailyBuckets(ws.saved, (l) => l.savedAt, bucketDays);
  const outDaily = dailyBuckets(ws.outreach, (e) => e.at, bucketDays);

  const group = <T,>(arr: T[], size: number, fn: (chunk: T[]) => T) =>
    size <= 1 ? arr : Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => fn(arr.slice(i * size, i * size + size)));
  const step = period === 90 ? 7 : 1;
  const sumChunk = (c: { key: string; label: string; value: number }[]) => ({ key: c[0].key, label: c[0].label, value: c.reduce((s, x) => s + x.value, 0) });
  const disc = group(discDaily, step, sumChunk);
  const nos = group(noSiteDaily, step, sumChunk);
  const sav = group(savedDaily, step, sumChunk);
  const out = group(outDaily, step, sumChunk);

  const industries = useMemo(() => {
    const m = new Map<string, number>();
    ok.forEach((h) => m.set(h.industry.toLowerCase(), (m.get(h.industry.toLowerCase()) ?? 0) + h.count));
    const sorted = [...m.entries()].sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5);
    const rest = sorted.slice(5).reduce((s, [, v]) => s + v, 0);
    return [...top, ...(rest ? [["other", rest] as [string, number]] : [])].map(([label, value], i) => ({
      label: label.charAt(0).toUpperCase() + label.slice(1), value, color: PALETTE[i % PALETTE.length],
    }));
  }, [ok]);

  const locations = useMemo(() => {
    const m = new Map<string, number>();
    ok.forEach((h) => m.set(h.location, (m.get(h.location) ?? 0) + h.count));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [ok]);

  const exportReport = () =>
    downloadCSV(
      [["Date", "Businesses discovered", "Without website", "Prospects saved", "Outreach actions"],
        ...discDaily.map((d, i) => [d.key, d.value, noSiteDaily[i].value, savedDaily[i].value, outDaily[i].value])],
      `autoreach-report-${period}d.csv`,
    );

  const empty = ws.history.length === 0 && ws.saved.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics"
        description="Discovery, qualification and outreach activity from this workspace."
        actions={
          <>
            <div className="inline-flex rounded-lg border bg-card p-0.5 shadow-xs" role="group" aria-label="Reporting period">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={period === p}
                  onClick={() => setPeriod(p)}
                  className={cn("rounded-md px-3 py-1.5 text-xs font-medium transition-colors", period === p ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}
                >
                  {p} days
                </button>
              ))}
            </div>
            <Button size="sm" variant="outline" onClick={exportReport} disabled={empty}>
              <Download className="h-4 w-4" />Export CSV
            </Button>
          </>
        }
      />

      {empty ? (
        <div className="panel">
          <EmptyState icon={BarChart3} title="No data yet" description="Analytics are built from your searches, saved prospects and outreach. Run a search to get started." action={<Button onClick={onFind}><Search className="h-4 w-4" />Find leads</Button>} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" key={period}>
            <StatCard label="Leads discovered" value={discovered} icon={Radar} tone="primary" hint={`${ok.length} successful searches`} />
            <StatCard label="Avg. results / search" value={ok.length ? Math.round(discovered / ok.length) : 0} icon={Search} hint={`last ${period} days`} delay={0.05} />
            <StatCard label="Prospects saved" value={saved.length} icon={Bookmark} hint={discovered ? `${Math.round((saved.length / discovered) * 100)}% of discovered` : "save rate"} delay={0.1} />
            <StatCard label="Outreach actions" value={outreach.length} icon={MessageCircle} hint="drafts, copies & opens" delay={0.15} />
          </div>

          <div className="grid gap-5 xl:grid-cols-3" key={`charts-${period}`}>
            <Panel title="Businesses discovered" description={period === 90 ? "Per week, split by website status" : "Per day, split by website status"} className="xl:col-span-2">
              <BarChart
                ariaLabel="Businesses discovered over time, by website status"
                data={disc.map((d, i) => ({ label: d.label, values: [nos[i].value, d.value - nos[i].value] }))}
                series={[{ label: "No website", color: "hsl(var(--chart-2))" }, { label: "Has website", color: "hsl(var(--chart-1))" }]}
                height={220}
              />
            </Panel>
            <Panel title="Top industries" description="By businesses discovered">
              {industries.length ? <DonutChart segments={industries} centerLabel="Discovered" size={150} className="sm:flex-col" /> : <p className="py-10 text-center text-sm text-muted-foreground">No searches in this period.</p>}
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-3" key={`more-${period}`}>
            <Panel title="Pipeline activity" description="Prospects saved and outreach actions" className="xl:col-span-2">
              <AreaChart
                ariaLabel="Prospects saved and outreach actions over time"
                labels={sav.map((d) => d.label)}
                series={[
                  { label: "Saved", values: sav.map((d) => d.value), color: "hsl(var(--chart-1))" },
                  { label: "Outreach", values: out.map((d) => d.value), color: "hsl(var(--chart-4))" },
                ]}
                height={220}
              />
            </Panel>
            <Panel title="Top locations" description="By businesses discovered">
              {locations.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No searches in this period.</p>
              ) : (
                <ul className="space-y-3.5">
                  {locations.map(([loc, n]) => (
                    <li key={loc}>
                      <div className="mb-1.5 flex justify-between gap-2 text-sm"><span className="truncate">{loc}</span><span className="font-medium tabular">{n}</span></div>
                      <Meter value={n} max={locations[0][1]} />
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 grid grid-cols-2 gap-3 border-t pt-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">No-website share</p>
                  <p className="text-lg font-semibold tabular">{discovered ? Math.round((noSite / discovered) * 100) : 0}%</p>
                </div>
                <div>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">{failed > 0 && <AlertTriangle className="h-3 w-3 text-warning" />}Failed searches</p>
                  <p className="text-lg font-semibold tabular">{failed} <span className="text-xs font-normal text-muted-foreground">of {searches.length}</span></p>
                </div>
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
