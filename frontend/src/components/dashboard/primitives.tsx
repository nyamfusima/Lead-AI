import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Globe, Star } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/animated-charts";
import { stageMeta, type Stage } from "@/lib/workspace";
import { cn } from "@/lib/utils";

import { prettyUrl, timeAgo } from "@/lib/format";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({
  title, description, action, children, className, bodyClassName, delay = 0,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.section
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={cn("panel min-w-0", className)}
    >
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </motion.section>
  );
}

export function StatCard({
  label, value, icon: Icon, hint, delta, tone = "default", delay = 0, format,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  hint?: string;
  /** Real period-over-period change, e.g. this week vs last week. */
  delta?: { value: number; label: string } | null;
  tone?: "default" | "primary";
  delay?: number;
  format?: (n: number) => string;
}) {
  const reduced = useReducedMotion();
  const primary = tone === "primary";
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative min-w-0 overflow-hidden rounded-xl border p-4 shadow-xs transition-shadow hover:shadow-md sm:p-5",
        primary ? "border-transparent bg-gradient-to-br from-primary to-brand-indigo text-white" : "bg-card",
      )}
    >
      {primary && <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10" />}
      <div className="flex items-center justify-between gap-2">
        <p className={cn("text-xs font-medium leading-snug sm:text-sm", primary ? "text-white/80" : "text-muted-foreground")}>{label}</p>
        <span className={cn("grid h-8 w-8 shrink-0 place-content-center rounded-lg", primary ? "bg-white/15" : "bg-primary-soft text-primary")}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        <AnimatedNumber value={value} format={format} />
      </p>
      <div className={cn("mt-1.5 flex flex-wrap items-center gap-1.5 text-xs", primary ? "text-white/75" : "text-muted-foreground")}>
        {delta && delta.value !== 0 && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold tabular",
              primary ? "bg-white/15 text-white" : delta.value > 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
            )}
          >
            {delta.value > 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {delta.value > 0 ? "+" : ""}
            {delta.value}
          </span>
        )}
        <span className="line-clamp-2 leading-snug">{delta && delta.value !== 0 ? delta.label : hint}</span>
      </div>
    </motion.div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }: {
  icon: React.ElementType;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <span className="mb-4 grid h-12 w-12 place-content-center rounded-xl border bg-primary-soft text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StageBadge({ stage, className }: { stage?: Stage; className?: string }) {
  const m = stageMeta(stage);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium", m.tone, className)}>
      <i className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />
      {m.label}
    </span>
  );
}

export function OpportunityBadge({ hasWebsite, compact }: { hasWebsite: boolean; compact?: boolean }) {
  return hasWebsite ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
      <Globe className="h-3 w-3" />
      {compact ? "Site" : "Has website"}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-warning/25 bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
      <Globe className="h-3 w-3" />
      {compact ? "No site" : "No website"}
    </span>
  );
}

export function Rating({ rating, reviews }: { rating?: number | null; reviews?: number | null }) {
  if (!rating) return <span className="text-xs text-muted-foreground">No rating</span>;
  const tone = rating >= 4.5 ? "text-success" : rating >= 4 ? "text-warning" : "text-muted-foreground";
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Star className={cn("h-3.5 w-3.5 fill-current", tone)} />
      <span className="text-sm font-medium tabular">{rating.toFixed(1)}</span>
      {reviews != null && <span className="text-xs text-muted-foreground tabular">({reviews.toLocaleString()})</span>}
    </span>
  );
}
