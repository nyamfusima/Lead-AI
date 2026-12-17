import { useMemo, useState } from "react";
import { Bookmark, Download, FileSpreadsheet, MessageCircle, Phone, Search, StickyNote, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, OpportunityBadge, PageHeader, Rating, StageBadge } from "@/components/dashboard/primitives";
import { timeAgo } from "@/lib/format";
import { StageSelect } from "@/components/dashboard/StageSelect";
import { STAGES, type SavedLead, type Stage } from "@/lib/workspace";
import { cn } from "@/lib/utils";

interface Props {
  saved: SavedLead[];
  onOpen: (l: SavedLead) => void;
  onStage: (ids: string[], s: Stage) => void;
  onDelete: (ids: string[]) => void;
  onExportCSV: (leads: SavedLead[]) => void;
  onExportSheets: (leads: SavedLead[]) => void;
  onWhatsApp: (l: SavedLead) => void;
  onScript: (l: SavedLead) => void;
  onFind: () => void;
}

export function ProspectsView({ saved, onOpen, onStage, onDelete, onExportCSV, onExportSheets, onWhatsApp, onScript, onFind }: Props) {
  const [tab, setTab] = useState<Stage | "all">("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<string[] | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: saved.length };
    STAGES.forEach((s) => (c[s.id] = saved.filter((l) => (l.status ?? "new") === s.id).length));
    return c;
  }, [saved]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return saved.filter(
      (l) =>
        (tab === "all" || (l.status ?? "new") === tab) &&
        (!q || [l.name, l.industry, l.location, l.address, l.email, l.phone, l.notes].filter(Boolean).join(" ").toLowerCase().includes(q)),
    );
  }, [saved, tab, query]);

  const sel = rows.filter((r) => selected.has(r.id));
  const all = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (saved.length === 0) {
    return (
      <div>
        <PageHeader title="Prospects" description="Businesses you've saved, with stages and notes." />
        <div className="panel">
          <EmptyState
            icon={Bookmark}
            title="No prospects yet"
            description="Save businesses from your search results to track them here. Prospects are stored in this browser."
            action={<Button onClick={onFind}><Search className="h-4 w-4" />Find leads</Button>}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Prospects"
        description={`${saved.length} saved businesses · stored locally in this browser`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => onExportCSV(sel.length ? sel : rows)}>
              <Download className="h-4 w-4" />Export CSV{sel.length ? ` (${sel.length})` : ""}
            </Button>
            <Button variant="outline" size="sm" onClick={() => onExportSheets(sel.length ? sel : rows)}>
              <FileSpreadsheet className="h-4 w-4" />Google Sheets
            </Button>
          </>
        }
      />

      {/* Stage tabs */}
      <div className="mb-3 flex gap-1 overflow-x-auto border-b scrollbar-thin" role="tablist" aria-label="Filter by stage">
        {[{ id: "all" as const, label: "All" }, ...STAGES].map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={tab === s.id}
            onClick={() => { setTab(s.id); setSelected(new Set()); }}
            className={cn(
              "relative -mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
              tab === s.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
            <span className={cn("rounded-full px-1.5 text-[11px] tabular", tab === s.id ? "bg-primary-soft" : "bg-muted")}>{counts[s.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search prospects, notes…" aria-label="Search prospects" className="h-9 pl-9" />
        </div>
        {sel.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-primary-soft px-3 py-1.5 text-sm sm:ml-auto">
            <span className="font-medium text-primary tabular">{sel.length} selected</span>
            <Select onValueChange={(v) => { onStage(sel.map((l) => l.id), v as Stage); setSelected(new Set()); }}>
              <SelectTrigger className="h-8 w-[150px] bg-card text-xs" aria-label="Move selected to stage"><SelectValue placeholder="Move to stage…" /></SelectTrigger>
              <SelectContent>{STAGES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
            <Button size="sm" variant="outline" className="h-8 text-destructive hover:text-destructive" onClick={() => setConfirm(sel.map((l) => l.id))}>
              <Trash2 className="h-3.5 w-3.5" />Remove
            </Button>
            <button type="button" onClick={() => setSelected(new Set())} aria-label="Clear selection" className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="panel py-12 text-center text-sm text-muted-foreground">No prospects match this view.</div>
      ) : (
        <>
          <div className="panel hidden overflow-hidden md:block">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
                      <Checkbox checked={all ? true : sel.length ? "indeterminate" : false} onCheckedChange={() => setSelected(all ? new Set() : new Set(rows.map((r) => r.id)))} aria-label="Select all" />
                    </th>
                    <th className="px-3 py-2.5 text-left font-medium">Business</th>
                    <th className="px-3 py-2.5 text-left font-medium">Contact</th>
                    <th className="px-3 py-2.5 text-left font-medium">Rating</th>
                    <th className="px-3 py-2.5 text-left font-medium">Opportunity</th>
                    <th className="px-3 py-2.5 text-left font-medium">Stage</th>
                    <th className="px-3 py-2.5 text-left font-medium">Saved</th>
                    <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((l) => (
                    <tr key={l.id} className={cn("border-b last:border-0 hover:bg-muted/40", selected.has(l.id) && "bg-primary-soft/60")}>
                      <td className="px-3 py-3"><Checkbox checked={selected.has(l.id)} onCheckedChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} /></td>
                      <td className="max-w-[240px] px-3 py-3">
                        <button type="button" onClick={() => onOpen(l)} className="block max-w-full truncate text-left font-medium hover:text-primary" title={l.name}>{l.name}</button>
                        <p className="flex items-center gap-1 truncate text-xs capitalize text-muted-foreground">
                          {[l.industry, l.location].filter(Boolean).join(" · ")}
                          {l.notes && <StickyNote className="h-3 w-3 shrink-0 text-primary" aria-label="Has notes" />}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        {l.phone ? <a href={`tel:${l.phone}`} className="block whitespace-nowrap tabular hover:text-primary">{l.phone}</a> : <span className="text-xs text-muted-foreground">No phone</span>}
                        {l.email && <a href={`mailto:${l.email}`} className="block max-w-[180px] truncate text-xs text-muted-foreground hover:text-primary">{l.email}</a>}
                      </td>
                      <td className="px-3 py-3"><Rating rating={l.rating} reviews={l.reviewCount} /></td>
                      <td className="px-3 py-3"><OpportunityBadge hasWebsite={l.hasWebsite} /></td>
                      <td className="px-3 py-3"><StageSelect value={l.status} onChange={(s) => onStage([l.id], s)} ariaLabel={`Stage for ${l.name}`} /></td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-muted-foreground">{timeAgo(l.savedAt)}</td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onWhatsApp(l)} aria-label={`WhatsApp ${l.name}`}><MessageCircle className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => onScript(l)} aria-label={`Call script for ${l.name}`}><Phone className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8 hover:text-destructive" onClick={() => setConfirm([l.id])} aria-label={`Remove ${l.name}`}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ul className="space-y-2.5 md:hidden">
            {rows.map((l) => (
              <li key={l.id} className={cn("panel p-4", selected.has(l.id) && "border-primary/40 bg-primary-soft/50")}>
                <div className="flex items-start gap-3">
                  <Checkbox className="mt-0.5" checked={selected.has(l.id)} onCheckedChange={() => toggle(l.id)} aria-label={`Select ${l.name}`} />
                  <button type="button" onClick={() => onOpen(l)} className="min-w-0 flex-1 text-left">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium leading-snug">{l.name}</p>
                      <StageBadge stage={l.status} />
                    </div>
                    <p className="mt-0.5 text-xs capitalize text-muted-foreground">{[l.industry, l.location].filter(Boolean).join(" · ")} · {timeAgo(l.savedAt)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Rating rating={l.rating} reviews={l.reviewCount} />
                      <OpportunityBadge hasWebsite={l.hasWebsite} compact />
                    </div>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {confirm?.length === 1 ? "this prospect" : `${confirm?.length} prospects`}?</AlertDialogTitle>
            <AlertDialogDescription>Their stage and notes will be deleted from this browser. This can’t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (confirm) onDelete(confirm); setSelected(new Set()); setConfirm(null); }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
