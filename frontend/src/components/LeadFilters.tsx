import { cn } from "@/lib/utils";
import { Globe, Star, Mail, SlidersHorizontal } from "lucide-react";
import type { Lead } from "@/components/ResultsTable";

export type WebsiteFilter = "all" | "has" | "none";
export type RatingFilter = "all" | "4.5" | "4.0" | "low";

export interface LeadFilterState {
  website: WebsiteFilter;
  rating: RatingFilter;
  emailOnly: boolean;
}

export const defaultLeadFilters: LeadFilterState = {
  website: "all",
  rating: "all",
  emailOnly: false,
};

export function applyLeadFilters(leads: Lead[], f: LeadFilterState): Lead[] {
  return leads.filter((l) => {
    if (f.website === "has" && !l.hasWebsite) return false;
    if (f.website === "none" && l.hasWebsite) return false;
    if (f.emailOnly && !l.email) return false;

    if (f.rating !== "all") {
      const r = l.rating ?? 0;
      if (f.rating === "4.5" && r < 4.5) return false;
      if (f.rating === "4.0" && r < 4.0) return false;
      // "low" = under 3 stars (and actually rated) — reputation / rebuild opportunities
      if (f.rating === "low" && (l.rating == null || r >= 3.0)) return false;
    }
    return true;
  });
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary/30 bg-primary-soft text-primary"
          : "border-border bg-card text-muted-foreground hover:border-muted-foreground/40 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

interface LeadFiltersProps {
  value: LeadFilterState;
  onChange: (next: LeadFilterState) => void;
  total: number;
  shown: number;
}

const LeadFilters = ({ value, onChange, total, shown }: LeadFiltersProps) => {
  const set = (patch: Partial<LeadFilterState>) => onChange({ ...value, ...patch });
  const isFiltered = value.website !== "all" || value.rating !== "all" || value.emailOnly;

  return (
    <div className="rounded-xl border bg-card p-3 shadow-xs">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {/* Website */}
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Globe className="h-3.5 w-3.5" /> Website
          </span>
          <Chip active={value.website === "all"} onClick={() => set({ website: "all" })}>All</Chip>
          <Chip active={value.website === "none"} onClick={() => set({ website: "none" })}>No site</Chip>
          <Chip active={value.website === "has"} onClick={() => set({ website: "has" })}>Has site</Chip>
        </div>

        {/* Rating */}
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Star className="h-3.5 w-3.5" /> Rating
          </span>
          <Chip active={value.rating === "all"} onClick={() => set({ rating: "all" })}>Any</Chip>
          <Chip active={value.rating === "4.5"} onClick={() => set({ rating: "4.5" })}>4.5+</Chip>
          <Chip active={value.rating === "4.0"} onClick={() => set({ rating: "4.0" })}>4.0+</Chip>
          <Chip active={value.rating === "low"} onClick={() => set({ rating: "low" })}>Under 3</Chip>
        </div>

        {/* Has email */}
        <Chip active={value.emailOnly} onClick={() => set({ emailOnly: !value.emailOnly })}>
          <span className="flex items-center gap-1">
            <Mail className="h-3 w-3" /> Has email
          </span>
        </Chip>

        {/* Count + reset */}
        <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {shown} of {total}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={() => onChange(defaultLeadFilters)}
              className="font-medium text-primary hover:underline"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default LeadFilters;
