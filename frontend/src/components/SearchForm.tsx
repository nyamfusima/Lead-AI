import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, MapPin, Briefcase, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchFormProps {
  onSearch: (industry: string, location: string) => void;
  isLoading: boolean;
  defaultIndustry?: string;
  defaultLocation?: string;
  /** "inline" puts fields and button on one row on wide screens. */
  layout?: "stacked" | "inline";
  className?: string;
}

const SearchForm = ({ onSearch, isLoading, defaultIndustry = "", defaultLocation = "", layout = "stacked", className }: SearchFormProps) => {
  const [industry, setIndustry] = useState(defaultIndustry);
  const [location, setLocation] = useState(defaultLocation);
  const id = useId();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const i = industry.trim();
    const l = location.trim();
    if (i && l && !isLoading) onSearch(i, l);
  };

  const inline = layout === "inline";

  return (
    <form onSubmit={handleSubmit} className={cn("w-full", className)} aria-busy={isLoading}>
      <div className={cn("grid gap-3", inline ? "lg:grid-cols-[1fr_1fr_auto] lg:items-end" : "md:grid-cols-2")}>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-industry`} className="text-sm font-medium text-foreground">
            Industry
          </label>
          <div className="relative">
            <Briefcase className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={`${id}-industry`}
              placeholder="e.g. plumbers, salons, dentists"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="h-11 pl-9"
              autoComplete="off"
              required
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-location`} className="text-sm font-medium text-foreground">
            City or area
          </label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id={`${id}-location`}
              placeholder="e.g. Cape Town, Durban North"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="h-11 pl-9"
              autoComplete="off"
              required
            />
          </div>
        </div>
        <Button
          type="submit"
          disabled={isLoading || !industry.trim() || !location.trim()}
          className={cn("h-11 font-semibold", inline ? "w-full lg:w-auto lg:px-6" : "w-full md:col-span-2")}
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {isLoading ? "Searching…" : "Find leads"}
        </Button>
      </div>
    </form>
  );
};

export default SearchForm;
