import { useMemo, useState } from "react";
import {
  ArrowDown, ArrowUp, ArrowUpDown, Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Download, ExternalLink,
  FileSpreadsheet, Frown, Mail, MessageCircle, Phone, Search, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import LeadFilters, { applyLeadFilters, defaultLeadFilters, type LeadFilterState } from "@/components/LeadFilters";
import type { Lead } from "@/components/ResultsTable";
import { OpportunityBadge, Rating } from "@/components/dashboard/primitives";
import { prettyUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

type SortKey = "name" | "rating" | "reviews" | "opportunity";
const PAGE_SIZE = 15;

const keyOf = (l: Lead, i: number) => l.placeId ?? `${l.name}-${l.phone}-${i}`;

export interface LeadsTableProps {
  leads: Lead[];
  isSaved: (l: Lead) => boolean;
  onSave: (leads: Lead[]) => void;
  onExportCSV: (leads: Lead[]) => void;
  onExportSheets: (leads: Lead[]) => void;
  onReviews: (l: Lead) => void;
  onWhatsApp: (l: Lead) => void;
  onScript: (l: Lead) => void;
}

function IconAction({ label, onClick, children, className }: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          className={cn(
            "grid h-8 w-8 place-content-center rounded-lg border bg-card text-muted-foreground shadow-xs transition-colors hover:border-primary/30 hover:bg-primary-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function LeadsTable({ leads, isSaved, onSave, onExportCSV, onExportSheets, onReviews, onWhatsApp, onScript }: LeadsTableProps) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<LeadFilterState>(defaultLeadFilters);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);

  const keyed = useMemo(() => leads.map((l, i) => ({ lead: l, key: keyOf(l, i) })), [leads]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const allowed = new Set(applyLeadFilters(leads, filters));
    let rows = keyed.filter(({ lead }) =>
      allowed.has(lead) &&
      (!q || [lead.name, lead.address, lead.phone, lead.email, lead.website].filter(Boolean).join(" ").toLowerCase().includes(q)),
    );
    if (sort) {
      const dir = sort.dir === "asc" ? 1 : -1;
      const val = (l: Lead) =>
        sort.key === "name" ? l.name.toLowerCase()
          : sort.key === "rating" ? (l.rating ?? -1)
            : sort.key === "reviews" ? (l.reviewCount ?? -1)
              : l.hasWebsite ? 1 : 0;
      rows = [...rows].sort((a, b) => (val(a.lead) > val(b.lead) ? dir : val(a.lead) < val(b.lead) ? -dir : 0));
    }
    return rows;
  }, [keyed, leads, filters, query, sort]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const pageRows = visible.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const selectedLeads = keyed.filter((r) => selected.has(r.key)).map((r) => r.lead);
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.key));
  const someOnPage = pageRows.some((r) => selected.has(r.key));

  const toggle = (key: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const togglePage = () =>
    setSelected((s) => {
      const n = new Set(s);
      pageRows.forEach((r) => (allOnPage ? n.delete(r.key) : n.add(r.key)));
      return n;
    });

  const setSortKey = (key: SortKey) =>
    setSort((s) => (s?.key !== key ? { key, dir: key === "name" ? "asc" : "desc" } : s.dir === "desc" ? { key, dir: "asc" } : null));

  const SortHead = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => {
    const active = sort?.key === k;
    const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return (
      <th className={cn("px-3 py-2.5 text-left font-medium", className)} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" onClick={() => setSortKey(k)} className={cn("inline-flex items-center gap-1 rounded hover:text-foreground", active && "text-foreground")}>
          {children}
          <Icon className="h-3 w-3" />
        </button>
      </th>
    );
  };

  const resetView = () => {
    setQuery("");
    setFilters(defaultLeadFilters);
    setPage(0);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(0); }}
            placeholder="Search within results"
            aria-label="Search within results"
            className="h-9 pl-9 pr-8"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => onExportCSV(selectedLeads.length ? selectedLeads : visible.map((r) => r.lead))}>
            <Download className="h-4 w-4" />
            Export CSV{selectedLeads.length ? ` (${selectedLeads.length})` : ""}
          </Button>
          <Button size="sm" variant="outline" onClick={() => onExportSheets(selectedLeads.length ? selectedLeads : visible.map((r) => r.lead))}>
            <FileSpreadsheet className="h-4 w-4" />
            Google Sheets
          </Button>
        </div>
      </div>

      <LeadFilters value={filters} onChange={(f) => { setFilters(f); setPage(0); }} total={leads.length} shown={visible.length} />

      {/* Bulk action bar */}
      {selectedLeads.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-primary-soft px-3 py-2 text-sm" role="region" aria-label="Bulk actions">
          <span className="font-medium text-primary tabular">{selectedLeads.length} selected</span>
          <span className="mx-1 h-4 w-px bg-primary/20" />
          <Button size="sm" className="h-8" onClick={() => { onSave(selectedLeads); setSelected(new Set()); }}>
            <Bookmark className="h-3.5 w-3.5" />
            Save to prospects
          </Button>
          <Button size="sm" variant="outline" className="h-8" onClick={() => onExportCSV(selectedLeads)}>
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs font-medium text-muted-foreground hover:text-foreground">
            Clear selection
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="panel flex flex-col items-center gap-3 py-12 text-center">
          <p className="text-sm font-medium">No results match your filters</p>
          <p className="text-sm text-muted-foreground">{leads.length} businesses were found. Adjust the filters to see them.</p>
          <Button size="sm" variant="outline" onClick={resetView}>Reset filters</Button>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="panel hidden overflow-hidden md:block">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="w-10 px-3 py-2.5">
                      <Checkbox
                        checked={allOnPage ? true : someOnPage ? "indeterminate" : false}
                        onCheckedChange={togglePage}
                        aria-label="Select all on this page"
                      />
                    </th>
                    <SortHead k="name">Business</SortHead>
                    <th className="px-3 py-2.5 text-left font-medium">Contact</th>
                    <th className="px-3 py-2.5 text-left font-medium">Website</th>
                    <SortHead k="rating">Rating</SortHead>
                    <SortHead k="opportunity">Opportunity</SortHead>
                    <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map(({ lead, key }) => {
                    const saved = isSaved(lead);
                    const checked = selected.has(key);
                    return (
                      <tr key={key} className={cn("border-b transition-colors last:border-0 hover:bg-muted/40", checked && "bg-primary-soft/60 hover:bg-primary-soft")}>
                        <td className="px-3 py-3 align-top">
                          <Checkbox checked={checked} onCheckedChange={() => toggle(key)} aria-label={`Select ${lead.name}`} />
                        </td>
                        <td className="max-w-[260px] px-3 py-3 align-top">
                          <p className="truncate font-medium text-foreground" title={lead.name}>{lead.name}</p>
                          {lead.address && <p className="mt-0.5 truncate text-xs text-muted-foreground" title={lead.address}>{lead.address}</p>}
                        </td>
                        <td className="px-3 py-3 align-top">
                          {lead.phone ? (
                            <a href={`tel:${lead.phone}`} className="block whitespace-nowrap tabular hover:text-primary">{lead.phone}</a>
                          ) : (
                            <span className="text-xs text-muted-foreground">No phone</span>
                          )}
                          {lead.email && (
                            <a href={`mailto:${lead.email}`} className="mt-0.5 flex max-w-[200px] items-center gap-1 text-xs text-muted-foreground hover:text-primary">
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="truncate">{lead.email}</span>
                            </a>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top">
                          {lead.website ? (
                            <a href={lead.website} target="_blank" rel="noopener noreferrer" className="flex max-w-[170px] items-center gap-1 text-primary hover:underline">
                              <span className="truncate">{prettyUrl(lead.website)}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-xs text-muted-foreground">None</span>
                          )}
                        </td>
                        <td className="px-3 py-3 align-top"><Rating rating={lead.rating} reviews={lead.reviewCount} /></td>
                        <td className="px-3 py-3 align-top"><OpportunityBadge hasWebsite={lead.hasWebsite} /></td>
                        <td className="px-3 py-3 align-top">
                          <div className="flex items-center justify-end gap-1.5">
                            <IconAction label="Negative reviews" onClick={() => onReviews(lead)}><Frown className="h-4 w-4" /></IconAction>
                            <IconAction label="WhatsApp message" onClick={() => onWhatsApp(lead)}><MessageCircle className="h-4 w-4" /></IconAction>
                            <IconAction label="Cold-call script" onClick={() => onScript(lead)}><Phone className="h-4 w-4" /></IconAction>
                            <IconAction
                              label={saved ? "Saved to prospects" : "Save to prospects"}
                              onClick={() => !saved && onSave([lead])}
                              className={saved ? "border-primary/30 bg-primary-soft text-primary" : "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"}
                            >
                              {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                            </IconAction>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-2.5 md:hidden">
            {pageRows.map(({ lead, key }) => {
              const saved = isSaved(lead);
              return (
                <li key={key} className={cn("panel p-4", selected.has(key) && "border-primary/40 bg-primary-soft/50")}>
                  <div className="flex items-start gap-3">
                    <Checkbox className="mt-0.5" checked={selected.has(key)} onCheckedChange={() => toggle(key)} aria-label={`Select ${lead.name}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium leading-snug">{lead.name}</p>
                        <OpportunityBadge hasWebsite={lead.hasWebsite} compact />
                      </div>
                      {lead.address && <p className="mt-0.5 text-xs text-muted-foreground">{lead.address}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <Rating rating={lead.rating} reviews={lead.reviewCount} />
                        {lead.phone && <a href={`tel:${lead.phone}`} className="tabular text-foreground">{lead.phone}</a>}
                      </div>
                      {(lead.email || lead.website) && (
                        <div className="mt-1 space-y-0.5 text-xs">
                          {lead.email && <a href={`mailto:${lead.email}`} className="block truncate text-muted-foreground">{lead.email}</a>}
                          {lead.website && <a href={lead.website} target="_blank" rel="noopener noreferrer" className="block truncate text-primary">{prettyUrl(lead.website)}</a>}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-1.5 border-t pt-3 [&>button]:h-auto [&>button]:flex-col [&>button]:gap-1 [&>button]:py-2 [&>button]:text-[11px]">
                    <Button size="sm" variant="outline" className="h-9 px-0" onClick={() => onReviews(lead)} ><Frown className="h-4 w-4" />Reviews</Button>
                    <Button size="sm" variant="outline" className="h-9 px-0" onClick={() => onWhatsApp(lead)} ><MessageCircle className="h-4 w-4" />WhatsApp</Button>
                    <Button size="sm" variant="outline" className="h-9 px-0" onClick={() => onScript(lead)} ><Phone className="h-4 w-4" />Script</Button>
                    <Button size="sm" variant={saved ? "secondary" : "default"} className="h-9 px-0" onClick={() => !saved && onSave([lead])} >
                      {saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      {saved ? "Saved" : "Save"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <span className="tabular">
              {current * PAGE_SIZE + 1}–{Math.min(visible.length, (current + 1) * PAGE_SIZE)} of {visible.length}
            </span>
            {pages > 1 && (
              <div className="flex items-center gap-1">
                <Button size="sm" variant="outline" className="h-8 w-8 p-0" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 tabular">{current + 1} / {pages}</span>
                <Button size="sm" variant="outline" className="h-8 w-8 p-0" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
