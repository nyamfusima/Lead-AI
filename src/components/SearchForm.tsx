import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, MapPin, Briefcase } from "lucide-react";
import { motion } from "framer-motion";

interface SearchFormProps {
  onSearch: (industry: string, location: string) => void;
  isLoading: boolean;
}

const SearchForm = ({ onSearch, isLoading }: SearchFormProps) => {
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (industry && location) onSearch(industry, location);
  };

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full"
    >
      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
            Industry
          </label>
          <Input
            placeholder="e.g. plumber, salon, dentist, restaurant"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="h-12"
          />
        </div>
        <div className="space-y-1.5">
          <label className="flex items-center gap-1.5 text-sm font-medium text-foreground">
            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
            City / Location
          </label>
          <Input
            placeholder="e.g. Cape Town, Johannesburg, Durban"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="h-12"
          />
        </div>
      </div>
      <Button
        type="submit"
        variant="gradient"
        disabled={isLoading || !industry || !location}
        className="h-12 w-full text-sm font-semibold disabled:opacity-50"
      >
        {isLoading ? (
          <>
            <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Scanning businesses...
          </>
        ) : (
          <>
            <Search className="mr-2 h-4 w-4" />
            Search Leads
          </>
        )}
      </Button>
    </motion.form>
  );
};

export default SearchForm;
