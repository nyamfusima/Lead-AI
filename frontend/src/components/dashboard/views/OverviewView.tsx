import { useMemo } from "react";
import { ArrowRight, Bookmark, Globe, MessageCircle, Radar, Search, Sparkles, Trophy, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AreaChart, DonutChart, Meter } from "@/components/ui/animated-charts";
import SearchForm from "@/components/SearchForm";
import { EmptyState, PageHeader, Panel, StageBadge, StatCard } from "@/components/dashboard/primitives";
import { timeAgo } from "@/lib/format";
import type { DashboardView } from "@/components/dashboard/nav";
import { STAGES, dailyBuckets, type Workspace } from "@/lib/workspace";

const WEEK = 7 * 86400000;
const inRange = (iso: string, from: number, to: number) => {
  const t = new Date(iso).getTime();
  return t >= from && t < to;
};

const STAGE_COLORS: Record<string, string> = {
  new: "hsl(var(--chart-1))",
  contacted: "hsl(var(--chart-3))",
  proposal: "hsl(var(--chart-2))",
  won: "hsl(var(--chart-4))",
  lost: "hsl(220 14% 80%)",
};

export function OverviewView({
  ws, name, onNavigate, onSearch, searching,
}: {
  ws: Workspace;
  name?: string;
  onNavigate: (v: DashboardView) => void;
  onSearch: (industry: string, location: string) => void;
  searching: boolean;
}) {
  const { saved, history, outreach } = ws;

  const m = useMemo(() => {
    const now = Date.now();
    const okSearches = history.filter((h) => h.status !== "failed");
    const thisWeek = (iso: string) => inRange(iso, now - WEEK, now + 1);
    const lastWeek = (iso: string) => inRange(iso, now - 2 * WEEK, now - WEEK);
    const savedThis = saved.filter((l) => thisWeek(l.savedAt)).length;
    const savedLast = saved.filter((l) => lastWeek(l.savedAt)).length;
    const discThis = okSearches.filter((h) => thisWeek(h.at)).reduce((s, h) => s + h.count, 0);
    const discLast = okSearches.filter((h) => lastWeek(h.at)).reduce((s, h) => s + h.count, 0);
    const outThis = outreach.filter((e) => thisWeek(e.at)).length;
    const outLast = outreach.filter((e) => lastWeek(e.at)).length;
    const discovered = okSearches.reduce((s, h) => s + h.count, 0);
    const won = saved.filter((l) => l.status === "won").length;
    const closed = saved.filter((l) => l.status === "won" || l.status === "lost").length;
    return {
      discovered, discThis, discLast, savedThis, savedLast, outThis, outLast, won, closed,
      noSite: saved.filter((l) => !l.hasWebsite).length,
      withEmail: saved.filter((l) => l.email).length,
      topRated: saved.filter((l) => (l.rating ?? 0) >= 4.5).length,
      contacted: saved.filter((l) => l.status && l.status !== "new").length,
    };
  }, [saved, history, outreach]);

  const days = 14;
  const discovered = dailyBuckets(history.filter((h) => h.status !== "failed"), (h) => h.at, days, (h) => h.count);
  const savedDaily = dailyBuckets(saved, (l) => l.savedAt, days);
  const stageSegments = STAGES.map((s) => ({ label: s.label, value: saved.filter((l) => (l.status ?? "new") === s.id).length, color: STAGE_COLORS[s.id] }));

  const activity = useMemo(() => {
    type Row = { at: string; icon: React.ElementType; title: string; meta: string };
    const rows: Row[] = [
      ...history.slice(0, 20).map((h) => ({
        at: h.at,
        icon: Search,
        title: h.status === "failed" ? `Search failed: ${h.industry} in ${h.location}` : `Searched ${h.industry} in ${h.location}`,
        meta: h.status === "failed" ? (h.error ?? "Upstream error") : `${h.count} businesses${h.status === "partial" ? " (partial)" : ""}`,
      })),
      ...saved.slice(0, 20).map((l) => ({ at: l.savedAt, icon: Bookmark, title: `Saved ${l.name}`, meta: [l.industry, l.location].filter(Boolean).join(" · ") || "Prospect" })),
      ...outreach.slice(0, 20).map((e) => ({
        at: e.at,
        icon: MessageCircle,
        title: `${e.action === "drafted" ? "Drafted" : e.action === "copied" ? "Copied" : "Opened in WhatsApp"}: ${e.leadName}`,
        meta: e.channel === "whatsapp" ? "WhatsApp message" : "Call script",
      })),
    ];
    return rows.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 7);
  }, [history, saved, outreach]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const isNew = saved.length === 0 && history.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${greeting}${name ? `, ${name.split(" ")[0]}` : ""}`}
        description={isNew ? "Run your first search to start building your pipeline." : "Here's how your prospecting is going."}
        actions={
          <Button onClick={() => onNavigate("find")}>
            <Search className="h-4 w-4" />
            Find leads
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Leads discovered"
          value={m.discovered}
          icon={Radar}
          tone="primary"
          hint="from all searches"
          delta={{ value: m.discThis - m.discLast, label: "vs last week" }}
        />
        <StatCard label="Prospects saved" value={saved.length} icon={Users} hint="in your workspace" delta={{ value: m.savedThis - m.savedLast, label: "vs last week" }} delay={0.05} />
        <StatCard label="No-website leads" value={m.noSite} icon={Globe} hint="saved high-opportunity leads" delay={0.1} />
        <StatCard label="Outreach actions" value={outreach.length} icon={MessageCircle} hint="drafts, copies & opens" delta={{ value: m.outThis - m.outLast, label: "vs last week" }} delay={0.15} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel
          title="Lead acquisition"
          description={`Businesses discovered vs prospects saved · last ${days} days`}
          className="xl:col-span-2"
          delay={0.1}
          action={
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-chart-1" />Discovered</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-chart-2" />Saved</span>
            </div>
          }
        >
          {history.length === 0 && saved.length === 0 ? (
            <EmptyState icon={Radar} title="No activity yet" description="Your discovery trend appears here after your first search." className="py-10" />
          ) : (
            <AreaChart
              ariaLabel="Businesses discovered and prospects saved per day"
              labels={discovered.map((d) => d.label)}
              series={[
                { label: "Discovered", values: discovered.map((d) => d.value), color: "hsl(var(--chart-1))" },
                { label: "Saved", values: savedDaily.map((d) => d.value), color: "hsl(var(--chart-2))", fill: false },
              ]}
              height={220}
            />
          )}
        </Panel>

        <Panel title="Pipeline" description="Saved prospects by stage" delay={0.15} action={
          <button type="button" onClick={() => onNavigate("pipeline")} className="text-xs font-medium text-primary hover:underline">Open board</button>
        }>
          {saved.length === 0 ? (
            <EmptyState icon={Trophy} title="No prospects yet" description="Save leads from a search to build your pipeline." className="py-8" />
          ) : (
            <DonutChart segments={stageSegments} centerLabel="Prospects" size={150} className="sm:flex-col xl:flex-col 2xl:flex-row" />
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Lead quality" description="Across your saved prospects" delay={0.2}>
          {saved.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Save prospects to see quality signals.</p>
          ) : (
            <div className="space-y-4">
              {[
                { label: "No website (high opportunity)", value: m.noSite, color: "hsl(var(--warning))" },
                { label: "Public email found", value: m.withEmail, color: "hsl(var(--chart-1))" },
                { label: "Rated 4.5★ or higher", value: m.topRated, color: "hsl(var(--chart-4))" },
                { label: "Contacted or further", value: m.contacted, color: "hsl(var(--chart-2))" },
              ].map((r) => (
                <div key={r.label}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{r.label}</span>
                    <span className="font-medium tabular">
                      {r.value} <span className="text-muted-foreground">/ {saved.length}</span>
                    </span>
                  </div>
                  <Meter value={r.value} max={saved.length} color={r.color} label={r.label} />
                </div>
              ))}
              {m.closed > 0 && (
                <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  Win rate on closed deals: <span className="font-semibold text-foreground tabular">{Math.round((m.won / m.closed) * 100)}%</span> ({m.won} won of {m.closed})
                </p>
              )}
            </div>
          )}
        </Panel>

        <Panel title="Recent activity" description="Searches, saves and outreach" delay={0.25} bodyClassName="p-2">
          {activity.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">Nothing here yet.</p>
          ) : (
            <ul>
              {activity.map((a, i) => (
                <li key={i} className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/50">
                  <span className="grid h-8 w-8 shrink-0 place-content-center rounded-lg bg-primary-soft text-primary">
                    <a.icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium first-letter:uppercase">{a.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.meta}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Quick search" description="Jump straight into discovery" delay={0.3} className="lg:col-span-2 xl:col-span-1">
          <SearchForm onSearch={onSearch} isLoading={searching} />
          {saved.length > 0 && (
            <div className="mt-5 border-t pt-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Latest prospects</p>
                <button type="button" onClick={() => onNavigate("prospects")} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                  View all <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <ul className="space-y-1">
                {saved.slice(0, 4).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                    <span className="truncate">{l.name}</span>
                    <StageBadge stage={l.status} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {isNew && (
            <p className="mt-4 flex items-start gap-2 rounded-lg bg-primary-soft p-3 text-xs text-primary">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Tip: try “plumbers” in your city, then filter for businesses without a website.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
