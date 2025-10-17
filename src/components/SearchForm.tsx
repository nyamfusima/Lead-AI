import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Search } from "lucide-react";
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
      transition={{ duration: 0.5, delay: 0.2 }}
      className="container mx-auto max-w-4xl px-4 -mt-8"
    >
      <Card className="p-8 shadow-lg border-2">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="industry" className="text-sm font-medium">
                Industry
              </label>
              <Input
                id="industry"
                placeholder="e.g. plumber, salon, electrician"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="location" className="text-sm font-medium">
                Location
              </label>
              <Input
                id="location"
                placeholder="e.g. King William's Town, Cape Town"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-12"
              />
            </div>
          </div>
          <Button
            type="submit"
            className="w-full h-12 text-lg"
            disabled={isLoading || !industry || !location}
          >
            <Search className="mr-2 h-5 w-5" />
            {isLoading ? "Searching..." : "Search Leads"}
          </Button>
        </form>
      </Card>
    </motion.div>
  );
};

export default SearchForm;
