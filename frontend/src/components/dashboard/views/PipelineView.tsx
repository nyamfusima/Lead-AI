import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Columns3, GripVertical, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/ui/animated-charts";
import { EmptyState, OpportunityBadge, PageHeader, Rating } from "@/components/dashboard/primitives";
import { timeAgo } from "@/lib/format";
import { StageSelect } from "@/components/dashboard/StageSelect";
import { STAGES, type SavedLead, type Stage } from "@/lib/workspace";
import { cn } from "@/lib/utils";

export function PipelineView({ saved, onStage, onOpen, onFind }: {
  saved: SavedLead[];
  onStage: (ids: string[], s: Stage) => void;
  onOpen: (l: SavedLead) => void;
  onFind: () => void;
}) {
  const reduced = useReducedMotion();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const by = (s: Stage) => saved.filter((l) => (l.status ?? "new") === s);
  const total = saved.length;
  const reachedContact = saved.filter((l) => l.status && l.status !== "new").length;
  const won = by("won").length;
  const closed = won + by("lost").length;

  if (total === 0) {
    return (
      <div>
        <PageHeader title="Pipeline" description="Move prospects from first contact to a won deal." />
        <div className="panel">
          <EmptyState icon={Columns3} title="Your pipeline is empty" description="Saved prospects appear here as cards you can move between stages." action={<Button onClick={onFind}><Search className="h-4 w-4" />Find leads</Button>} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Pipeline" description="Drag cards between stages, or change a card's stage from its menu." />

      <div className="panel mb-5 grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
        <Conv label="Contact rate" value={reachedContact} of={total} hint="prospects moved past New" />
        <Conv label="Proposal rate" value={by("proposal").length + won} of={total} hint="reached proposal or won" />
        <Conv label="Win rate" value={won} of={closed} hint={closed ? `${won} won of ${closed} closed` : "no closed deals yet"} color="hsl(var(--chart-4))" />
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-2 scrollbar-thin sm:-mx-6 sm:px-6">
        <div className="grid min-w-[1050px] grid-cols-5 gap-3">
          {STAGES.map((stage, col) => {
            const items = by(stage.id);
            return (
              <section
                key={stage.id}
                aria-label={`${stage.label} stage`}
                onDragOver={(e) => { e.preventDefault(); setOver(stage.id); }}
                onDragLeave={() => setOver((o) => (o === stage.id ? null : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragId;
                  if (id) onStage([id], stage.id);
                  setDragId(null);
                  setOver(null);
                }}
                className={cn(
                  "flex min-h-[420px] flex-col rounded-xl border bg-muted/40 p-2 transition-colors",
                  over === stage.id && "border-primary/40 bg-primary-soft",
                )}
              >
                <header className="flex items-center gap-2 px-2 pb-2 pt-1">
                  <i className={cn("h-2 w-2 rounded-full", stage.dot)} />
                  <h2 className="text-sm font-semibold">{stage.label}</h2>
                  <span className="ml-auto rounded-full bg-card px-2 text-xs font-medium text-muted-foreground tabular shadow-xs">{items.length}</span>
                </header>
                <div className="flex-1 space-y-2">
                  {items.map((l, i) => (
                    <div
                      key={l.id}
                      draggable
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", l.id); e.dataTransfer.effectAllowed = "move"; setDragId(l.id); }}
                      onDragEnd={() => { setDragId(null); setOver(null); }}
                    >
                    <motion.article
                      layout={!reduced}
                      initial={reduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: dragId === l.id ? 0.5 : 1, y: 0 }}
                      transition={{ duration: 0.25, delay: reduced ? 0 : Math.min(i, 8) * 0.03 + col * 0.04 }}
                      className="group cursor-grab rounded-lg border bg-card p-3 shadow-xs transition-shadow hover:shadow-md active:cursor-grabbing"
                    >
                      <div className="flex items-start gap-1.5">
                        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40 group-hover:text-muted-foreground" aria-hidden="true" />
                        <button type="button" onClick={() => onOpen(l)} className="min-w-0 flex-1 text-left">
                          <p className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary">{l.name}</p>
                          <p className="mt-0.5 truncate text-xs capitalize text-muted-foreground">{[l.industry, l.location].filter(Boolean).join(" · ")}</p>
                        </button>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-5">
                        <Rating rating={l.rating} />
                        <OpportunityBadge hasWebsite={l.hasWebsite} compact />
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5 pl-5">
                        <span className="text-[11px] text-muted-foreground">{timeAgo(l.updatedAt ?? l.savedAt)}</span>
                        <StageSelect value={l.status} onChange={(s) => onStage([l.id], s)} className="h-7 w-[112px]" ariaLabel={`Stage for ${l.name}`} />
                      </div>
                    </motion.article>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <p className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">Drop prospects here</p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Conv({ label, value, of, hint, color }: { label: string; value: number; of: number; hint: string; color?: string }) {
  const pct = of > 0 ? Math.round((value / of) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold tabular">{of > 0 ? `${pct}%` : "—"}</p>
      </div>
      <Meter value={value} max={Math.max(of, 1)} color={color} className="mt-2" label={label} />
      <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
