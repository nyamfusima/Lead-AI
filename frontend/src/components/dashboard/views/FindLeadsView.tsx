import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Clock, RefreshCw, SearchX, ShieldAlert, WifiOff, Search, Gauge, History } from "lucide-react";
import SearchForm from "@/components/SearchForm";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LeadsTable, type LeadsTableProps } from "@/components/dashboard/LeadsTable";
import { EmptyState, PageHeader } from "@/components/dashboard/primitives";
import { timeAgo } from "@/lib/format";
import type { Lead } from "@/components/ResultsTable";
import { SEARCH_ERROR_COPY, type SearchError, type SearchErrorKind } from "@/lib/search";
import type { SearchRecord } from "@/lib/workspace";
import { cn } from "@/lib/utils";

export type SearchState =
  | { phase: "idle" }
  | { phase: "loading"; industry: string; location: string; startedAt: number }
  | { phase: "done"; industry: string; location: string; leads: Lead[]; partial: boolean; warnings: string[] }
  | { phase: "error"; industry: string; location: string; error: SearchError };

const ERROR_ICON: Record<SearchErrorKind, React.ElementType> = {
  timeout: Clock,
  rate_limited: Gauge,
  auth: ShieldAlert,
  upstream: AlertTriangle,
  network: WifiOff,
  bad_request: AlertTriangle,
  server: AlertTriangle,
};

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="tabular">{Math.max(0, Math.floor((now - since) / 1000))}s</span>;
}

function LoadingState({ industry, location, startedAt }: { industry: string; location: string; startedAt: number }) {
  const reduced = useReducedMotion();
  return (
    <div className="panel overflow-hidden" role="status" aria-live="polite">
      <div className="relative h-1 overflow-hidden bg-primary-soft">
        {!reduced && (
          <motion.div
            className="absolute inset-y-0 w-1/3 rounded-full bg-primary"
            animate={{ x: ["-100%", "300%"] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
        <div>
          <p className="text-sm font-medium">
            Searching for <span className="text-primary">{industry}</span> in <span className="text-primary">{location}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Finding businesses, loading contact details and checking websites for emails. This usually takes 10–40 seconds.
          </p>
        </div>
        <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
          Elapsed <Elapsed since={startedAt} />
        </span>
      </div>
      <div className="divide-y">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-3.5">
            <Skeleton className="h-4 w-4 rounded" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="hidden h-3.5 w-24 sm:block" />
            <Skeleton className="hidden h-6 w-20 rounded-full md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ErrorState({ error, onRetry }: { error: SearchError; onRetry: () => void }) {
  const copy = SEARCH_ERROR_COPY[error.kind];
  const Icon = ERROR_ICON[error.kind];
  return (
    <div className="panel border-destructive/25" role="alert">
      <div className="flex flex-col items-start gap-4 p-5 sm:flex-row">
        <span className="grid h-10 w-10 shrink-0 place-content-center rounded-lg bg-destructive/10 text-destructive">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">Search failed: {copy.title.toLowerCase()}</p>
          <p className="mt-1 text-sm text-muted-foreground">{copy.hint}</p>
          {error.message && error.message !== copy.title && (
            <p className="mt-2 rounded-md bg-muted px-2.5 py-1.5 font-mono text-xs text-muted-foreground">
              {error.status ? `HTTP ${error.status} · ` : ""}{error.message}
            </p>
          )}
        </div>
        <Button onClick={onRetry} variant="outline" className="shrink-0">
          <RefreshCw className="h-4 w-4" />
          Try again
        </Button>
      </div>
    </div>
  );
}

interface Props extends Omit<LeadsTableProps, "leads"> {
  state: SearchState;
  history: SearchRecord[];
  onSearch: (industry: string, location: string) => void;
}

export function FindLeadsView({ state, history, onSearch, ...table }: Props) {
  const busy = state.phase === "loading";
  const last = state.phase === "idle" ? history[0] : state;
  const recent = history.filter((h, i, arr) => arr.findIndex((x) => x.industry === h.industry && x.location === h.location) === i).slice(0, 6);

  return (
    <div>
      <PageHeader title="Find leads" description="Search Google business listings by industry and area, then qualify and save the best prospects." />

      <div className="panel mb-5 p-4 sm:p-5">
        <SearchForm
          key={last ? `${last.industry}|${last.location}` : "blank"}
          onSearch={onSearch}
          isLoading={busy}
          layout="inline"
          defaultIndustry={last?.industry ?? ""}
          defaultLocation={last?.location ?? ""}
        />
        {recent.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <History className="h-3.5 w-3.5" /> Recent
            </span>
            {recent.map((h) => (
              <button
                key={h.id}
                type="button"
                disabled={busy}
                onClick={() => onSearch(h.industry, h.location)}
                className="rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary-soft hover:text-primary disabled:opacity-50"
                title={`${h.status === "failed" ? "Failed" : `${h.count} results`} · ${timeAgo(h.at)}`}
              >
                <span className="capitalize">{h.industry}</span> · {h.location}
              </button>
            ))}
          </div>
        )}
      </div>

      {state.phase === "idle" && (
        <div className="panel">
          <EmptyState
            icon={Search}
            title="Start with an industry and a location"
            description="Results include phone numbers, websites, public emails and Google ratings. Businesses without a website are flagged as opportunities."
          />
        </div>
      )}

      {state.phase === "loading" && <LoadingState industry={state.industry} location={state.location} startedAt={state.startedAt} />}

      {state.phase === "error" && <ErrorState error={state.error} onRetry={() => onSearch(state.industry, state.location)} />}

      {state.phase === "done" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground tabular">{state.leads.length}</span> businesses for{" "}
              <span className="font-medium capitalize text-foreground">{state.industry}</span> in{" "}
              <span className="font-medium text-foreground">{state.location}</span>
              {state.leads.length > 0 && (
                <>
                  {" · "}
                  <span className="font-medium text-warning tabular">{state.leads.filter((l) => !l.hasWebsite).length}</span> without a website
                </>
              )}
            </p>
          </div>

          {state.partial && (
            <div className={cn("flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm")} role="status">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div>
                <p className="font-medium text-foreground">Partial results</p>
                <p className="text-muted-foreground">
                  {state.warnings.length ? state.warnings.join(" ") : "Some lookups failed, so this list may be incomplete."} Run the search again for a fuller list.
                </p>
              </div>
            </div>
          )}

          {state.leads.length === 0 ? (
            <div className="panel">
              <EmptyState
                icon={SearchX}
                title="No businesses found"
                description={`The search completed successfully but returned no listings for “${state.industry}” in “${state.location}”. Try a broader industry term or a nearby city.`}
              />
            </div>
          ) : (
            <LeadsTable leads={state.leads} {...table} />
          )}
        </motion.div>
      )}
    </div>
  );
}
