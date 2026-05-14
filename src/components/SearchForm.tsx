import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, MapPin, Briefcase } from "lucide-react";
import { motion } from "framer-motion";

interface SearchFormProps {
  onSearch: (industry: string, location: string) => void;
  isLoading: boolean;
  dark?: boolean;
}

const SearchForm = ({ onSearch, isLoading, dark = false }: SearchFormProps) => {
  const [industry, setIndustry] = useState("");
  const [location, setLocation] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (industry && location) onSearch(industry, location);
  };

  const inputClass = dark
    ? "h-12 bg-white/10 border-white/20 text-white placeholder:text-gray-500 focus-visible:ring-white/30"
    : "h-12";

  const labelClass = dark ? "text-gray-300" : "text-foreground";

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="w-full"
    >
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="space-y-1.5">
          <label className={`text-sm font-medium flex items-center gap-1.5 ${labelClass}`}>
            <Briefcase className="h-3.5 w-3.5 opacity-60" />
            Industry
          </label>
          <Input
            placeholder="e.g. plumber, salon, dentist, restaurant"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="space-y-1.5">
          <label className={`text-sm font-medium flex items-center gap-1.5 ${labelClass}`}>
            <MapPin className="h-3.5 w-3.5 opacity-60" />
            City / Location
          </label>
          <Input
            placeholder="e.g. Cape Town, Johannesburg, Durban"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <Button
        type="submit"
        disabled={isLoading || !industry || !location}
        className={`w-full h-12 text-sm font-semibold ${dark ? "bg-white text-black hover:bg-white/90" : ""}`}
        variant={dark ? "outline" : "default"}
        style={dark ? { background: "white", color: "black" } : {}}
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
