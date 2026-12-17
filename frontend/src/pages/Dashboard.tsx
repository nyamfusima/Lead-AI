import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Command as CommandIcon, Menu, Search } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { AppSidebar, SidebarNav } from "@/components/dashboard/AppSidebar";
import { NAV, initials, useSidebarCollapsed, type DashboardView } from "@/components/dashboard/nav";
import { OverviewView } from "@/components/dashboard/views/OverviewView";
import { FindLeadsView, type SearchState } from "@/components/dashboard/views/FindLeadsView";
import { ProspectsView } from "@/components/dashboard/views/ProspectsView";
import { PipelineView } from "@/components/dashboard/views/PipelineView";
import { OutreachView } from "@/components/dashboard/views/OutreachView";
import { AnalyticsView } from "@/components/dashboard/views/AnalyticsView";
import { ProspectDrawer } from "@/components/dashboard/ProspectDrawer";
import ZapierExportModal from "@/components/ZapierExportModal";
import ScriptModal, { type ScriptLead } from "@/components/ScriptModal";
import ReviewsModal from "@/components/ReviewsModal";
import WhatsAppModal from "@/components/WhatsAppModal";
import PricingModal from "@/components/PricingModal";
import type { Lead } from "@/components/ResultsTable";
import { runSearch, SearchError, SEARCH_ERROR_COPY } from "@/lib/search";
import { downloadCSV, leadCsvHeader, leadCsvRow, sameLead, useWorkspace, type SavedLead } from "@/lib/workspace";
import { attributeFromCookie } from "@/lib/attribution";
import { referralToastDue, markReferralToastShown, REFERRER_REWARD } from "@/lib/referral";
import { money } from "@/lib/currency";

const VIEWS = NAV.map((n) => n.id);
const isView = (v: string | null): v is DashboardView => !!v && (VIEWS as string[]).includes(v);

const Dashboard = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const view: DashboardView = isView(params.get("view")) ? (params.get("view") as DashboardView) : "overview";

  const ws = useWorkspace();
  const [search, setSearch] = useState<SearchState>({ phase: "idle" });
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const [mobileNav, setMobileNav] = useState(false);
  const [palette, setPalette] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [exportLeads, setExportLeads] = useState<Lead[] | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [scriptLead, setScriptLead] = useState<ScriptLead | null>(null);
  const [reviewsLead, setReviewsLead] = useState<ScriptLead | null>(null);
  const [whatsappLead, setWhatsappLead] = useState<ScriptLead | null>(null);

  const name = (user?.user_metadata?.full_name as string | undefined) || user?.email?.split("@")[0];
  const drawerLead = ws.saved.find((l) => l.id === drawerId) ?? null;

  const go = useCallback(
    (v: DashboardView) => {
      setParams(v === "overview" ? {} : { view: v });
      setMobileNav(false);
      window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    },
    [setParams, reduced],
  );

  // First-touch referral/affiliate attribution (idempotent).
  useEffect(() => {
    attributeFromCookie();
  }, []);

  // Keyboard: ⌘K / Ctrl+K command palette, "[" toggles the sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (e.key === "[" && !typing && !e.metaKey && !e.ctrlKey) {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCollapsed]);

  // Success-moment referral nudge: at most once per 24h.
  const fireReferralToast = useCallback(() => {
    if (!referralToastDue()) return;
    markReferralToastShown();
    toast({
      title: `Enjoying AutoReach? Invite & earn ${money(REFERRER_REWARD)}`,
      description: `Share your link and earn ${money(REFERRER_REWARD)} credit for every signup that converts. They get 20% off.`,
      action: (
        <ToastAction altText="Open referrals" onClick={() => navigate("/referrals")}>
          Invite
        </ToastAction>
      ),
    });
  }, [toast, navigate]);

  const handleSearch = async (industry: string, location: string) => {
    if (search.phase === "loading") return;
    if (view !== "find") go("find");
    setSearch({ phase: "loading", industry, location, startedAt: Date.now() });
    try {
      const { leads, partial, warnings } = await runSearch(industry, location);
      setSearch({ phase: "done", industry, location, leads, partial, warnings });
      ws.recordSearch({
        industry, location, status: partial ? "partial" : "ok", count: leads.length, noWebsite: leads.filter((l) => !l.hasWebsite).length,
      });
      if (leads.length > 0) {
        toast({
          title: partial ? "Search finished with partial results" : "Search complete",
          description: `${leads.length} businesses found in ${location}.`,
        });
        fireReferralToast();
      }
    } catch (err) {
      const error = err instanceof SearchError ? err : new SearchError("server", "Something went wrong.");
      setSearch({ phase: "error", industry, location, error });
      ws.recordSearch({ industry, location, status: "failed", count: 0, noWebsite: 0, error: SEARCH_ERROR_COPY[error.kind].title });
    }
  };

  const lastQuery = search.phase === "idle" ? null : { industry: search.industry, location: search.location };
  const toScriptLead = (lead: Lead & { industry?: string; location?: string }): ScriptLead => ({
    name: lead.name,
    placeId: lead.placeId,
    phone: lead.phone,
    phoneIntl: lead.phoneIntl,
    industry: lead.industry ?? lastQuery?.industry,
    location: lead.location ?? lastQuery?.location,
  });

  const isSaved = useCallback((l: Lead) => ws.saved.some((s) => sameLead(s, l)), [ws.saved]);
  const handleSave = (leads: Lead[]) => {
    const added = ws.saveLeads(leads, lastQuery);
    const skipped = leads.length - added;
    toast({
      description:
        added === 0
          ? leads.length === 1 ? "Already in your prospects" : "All selected leads are already saved"
          : `Saved ${added} ${added === 1 ? "prospect" : "prospects"}${skipped ? ` · ${skipped} already saved` : ""}`,
      action: added ? <ToastAction altText="View prospects" onClick={() => go("prospects")}>View</ToastAction> : undefined,
    });
  };

  const exportCSV = (leads: (Lead | SavedLead)[], filename: string) => {
    const withMeta = leads.some((l) => "savedAt" in l);
    downloadCSV(
      [
        withMeta ? [...leadCsvHeader, "Stage", "Industry", "Location", "Notes", "Saved At"] : leadCsvHeader,
        ...leads.map((l) => {
          const s = l as SavedLead;
          return withMeta ? [...leadCsvRow(l), s.status ?? "new", s.industry, s.location, s.notes, s.savedAt ? new Date(s.savedAt).toLocaleDateString() : ""] : leadCsvRow(l);
        }),
      ],
      filename,
    );
    toast({ description: `Exported ${leads.length} ${leads.length === 1 ? "row" : "rows"} to ${filename}` });
    fireReferralToast();
  };

  const counts = useMemo(() => ({ prospects: ws.saved.length }), [ws.saved.length]);
  const current = NAV.find((n) => n.id === view)!;

  const body = (() => {
    switch (view) {
      case "find":
        return (
          <FindLeadsView
            state={search}
            history={ws.history}
            onSearch={handleSearch}
            isSaved={isSaved}
            onSave={handleSave}
            onExportCSV={(l) => exportCSV(l, "autoreach_search_results.csv")}
            onExportSheets={(l) => setExportLeads(l)}
            onReviews={(l) => setReviewsLead(toScriptLead(l))}
            onWhatsApp={(l) => setWhatsappLead(toScriptLead(l))}
            onScript={(l) => setScriptLead(toScriptLead(l))}
          />
        );
      case "prospects":
        return (
          <ProspectsView
            saved={ws.saved}
            onOpen={(l) => setDrawerId(l.id)}
            onStage={(ids, status) => ws.updateLeads(ids, { status })}
            onDelete={(ids) => { ws.removeLeads(ids); toast({ description: `Removed ${ids.length} ${ids.length === 1 ? "prospect" : "prospects"}` }); }}
            onExportCSV={(l) => exportCSV(l, "autoreach_prospects.csv")}
            onExportSheets={(l) => setExportLeads(l)}
            onWhatsApp={(l) => setWhatsappLead(toScriptLead(l))}
            onScript={(l) => setScriptLead(toScriptLead(l))}
            onFind={() => go("find")}
          />
        );
      case "pipeline":
        return <PipelineView saved={ws.saved} onStage={(ids, status) => ws.updateLeads(ids, { status })} onOpen={(l) => setDrawerId(l.id)} onFind={() => go("find")} />;
      case "outreach":
        return (
          <OutreachView
            saved={ws.saved}
            outreach={ws.outreach}
            onWhatsApp={(l) => setWhatsappLead(toScriptLead(l))}
            onScript={(l) => setScriptLead(toScriptLead(l))}
            onFind={() => go("find")}
          />
        );
      case "analytics":
        return <AnalyticsView ws={ws} onFind={() => go("find")} />;
      default:
        return <OverviewView ws={ws} name={name} onNavigate={go} onSearch={handleSearch} searching={search.phase === "loading"} />;
    }
  })();

  return (
    <div className="flex min-h-screen bg-background">
      <AppSidebar
        active={view}
        onNavigate={go}
        counts={counts}
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        onUpgrade={() => setPricingOpen(true)}
      />

      {/* Mobile / tablet drawer */}
      <Sheet open={mobileNav} onOpenChange={setMobileNav}>
        <SheetContent side="left" className="flex w-[280px] flex-col gap-0 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 shrink-0 items-center border-b px-4"><Logo height={24} /></div>
          <div className="min-h-0 flex-1">
            <SidebarNav active={view} onNavigate={go} counts={counts} collapsed={false} onUpgrade={() => { setMobileNav(false); setPricingOpen(true); }} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="grid h-9 w-9 place-content-center rounded-lg border bg-card shadow-xs lg:hidden"
            onClick={() => setMobileNav(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>
          <Link to="/dashboard" className="lg:hidden" aria-label="AutoReach dashboard">
            <Logo variant="mark" height={20} className="sm:hidden" />
            <Logo height={22} className="hidden sm:block" />
          </Link>
          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
            <span className="text-muted-foreground">Workspace</span>
            <span className="text-muted-foreground/50">/</span>
            <span className="truncate font-medium">{current.label}</span>
          </nav>

          <button
            type="button"
            onClick={() => setPalette(true)}
            className="ml-auto flex h-9 items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:border-muted-foreground/40 hover:text-foreground sm:w-64"
            aria-label="Open command menu"
          >
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Search or jump to…</span>
            <kbd className="ml-auto hidden items-center gap-0.5 rounded border bg-muted px-1.5 font-sans text-[10px] font-medium sm:inline-flex">
              <CommandIcon className="h-2.5 w-2.5" />K
            </kbd>
          </button>
          <Button size="sm" className="hidden md:inline-flex" onClick={() => go("find")}>
            <Search className="h-4 w-4" />
            Find leads
          </Button>
          <span
            className="hidden h-9 w-9 shrink-0 place-content-center rounded-full bg-gradient-to-br from-primary to-brand-indigo text-xs font-semibold text-white sm:grid lg:hidden"
            aria-hidden="true"
          >
            {initials(name)}
          </span>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-[1400px] flex-1 px-4 pb-28 pt-6 sm:px-6 lg:py-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={view}
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {body}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Mobile / tablet bottom tab bar: thumb-reachable navigation */}
        <nav
          aria-label="Primary"
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        >
          <ul className="mx-auto grid max-w-lg grid-cols-5">
            {NAV.slice(0, 4).map((n) => {
              const on = view === n.id;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => go(n.id)}
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                      on ? "text-primary" : "text-muted-foreground active:text-foreground",
                    )}
                  >
                    {on && <motion.span layoutId="tabbar-active" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary" />}
                    <n.icon className="h-5 w-5" />
                    <span className="max-w-full truncate px-1">{n.label.replace("Find Leads", "Find")}</span>
                    {n.id === "prospects" && counts.prospects ? (
                      <span className="absolute right-[22%] top-2 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground tabular">{counts.prospects}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setMobileNav(true)}
                className={cn(
                  "flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground active:text-foreground",
                  !NAV.slice(0, 4).some((n) => n.id === view) && "text-primary",
                )}
                aria-label="More pages"
              >
                <Menu className="h-5 w-5" />
                <span>More</span>
              </button>
            </li>
          </ul>
        </nav>
      </div>

      {/* Command palette */}
      <CommandDialog open={palette} onOpenChange={setPalette}>
        <CommandInput placeholder="Jump to a page or prospect…" />
        <CommandList>
          <CommandEmpty>No matches.</CommandEmpty>
          <CommandGroup heading="Pages">
            {NAV.map((n) => (
              <CommandItem key={n.id} value={`${n.label} ${n.description}`} onSelect={() => { setPalette(false); go(n.id); }}>
                <n.icon className="mr-2 h-4 w-4 text-muted-foreground" />
                <span>{n.label}</span>
                <span className="ml-auto hidden text-xs text-muted-foreground sm:inline">{n.description}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          {ws.saved.length > 0 && (
            <CommandGroup heading="Prospects">
              {ws.saved.slice(0, 50).map((l) => (
                <CommandItem key={l.id} value={`${l.name} ${l.industry ?? ""} ${l.location ?? ""}`} onSelect={() => { setPalette(false); go("prospects"); setDrawerId(l.id); }}>
                  <span className="truncate">{l.name}</span>
                  <span className="ml-auto truncate pl-3 text-xs capitalize text-muted-foreground">{l.industry}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>

      <ProspectDrawer
        lead={drawerLead}
        outreach={ws.outreach}
        onClose={() => setDrawerId(null)}
        onStage={(status) => drawerLead && ws.updateLeads([drawerLead.id], { status })}
        onNotes={(notes) => { if (drawerLead) { ws.updateLeads([drawerLead.id], { notes }); toast({ description: "Notes saved" }); } }}
        onDelete={() => { if (drawerLead) { ws.removeLeads([drawerLead.id]); setDrawerId(null); toast({ description: "Prospect removed" }); } }}
        onWhatsApp={() => drawerLead && setWhatsappLead(toScriptLead(drawerLead))}
        onScript={() => drawerLead && setScriptLead(toScriptLead(drawerLead))}
        onReviews={() => drawerLead && setReviewsLead(toScriptLead(drawerLead))}
      />

      <ZapierExportModal open={!!exportLeads} onOpenChange={(o) => !o && setExportLeads(null)} leads={exportLeads ?? []} />
      <PricingModal open={pricingOpen} onOpenChange={setPricingOpen} />
      <ScriptModal
        open={!!scriptLead}
        onOpenChange={(o) => !o && setScriptLead(null)}
        lead={scriptLead}
        onGenerated={() => {
          if (scriptLead) ws.recordOutreach({ leadName: scriptLead.name, placeId: scriptLead.placeId, channel: "script", action: "drafted" });
          fireReferralToast();
        }}
      />
      <ReviewsModal open={!!reviewsLead} onOpenChange={(o) => !o && setReviewsLead(null)} lead={reviewsLead} />
      <WhatsAppModal
        open={!!whatsappLead}
        onOpenChange={(o) => !o && setWhatsappLead(null)}
        lead={whatsappLead}
        onGenerated={fireReferralToast}
        onAction={(action, message) => {
          if (whatsappLead) ws.recordOutreach({ leadName: whatsappLead.name, placeId: whatsappLead.placeId, channel: "whatsapp", action, preview: message.slice(0, 160) });
        }}
      />
    </div>
  );
};

export default Dashboard;
