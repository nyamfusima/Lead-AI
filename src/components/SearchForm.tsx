import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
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
    if (industry && location) {
      onSearch(industry, location);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="container mx-auto max-w-4xl px-4"
      id="how-it-works"
    >
      <div className="mb-6 text-center">
        <h2 className="text-2xl font-bold">Find your next client</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Search any industry and city to surface businesses ready for AI automation
        </p>
      </div>

      <Card className="p-6 shadow-md border">
        <form onSubmit={handleSubmit}>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div className="space-y-1.5">
              <label htmlFor="industry" className="text-sm font-medium flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
                Industry
              </label>
              <Input
                id="industry"
                placeholder="e.g. plumber, salon, dentist, restaurant"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="location" className="text-sm font-medium flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                City / Location
              </label>
              <Input
                id="location"
                placeholder="e.g. Cape Town, Johannesburg, Durban"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-11"
              />
            </div>
          </div>
          <Button
            type="submit"
            className="w-full h-11 text-sm font-medium"
            disabled={isLoading || !industry || !location}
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
        </form>
      </Card>
    </motion.div>
  );
};

export default SearchForm;
