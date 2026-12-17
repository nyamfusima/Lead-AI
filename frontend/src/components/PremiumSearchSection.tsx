import { useState } from "react";
import { motion } from "framer-motion";
import { Search, MapPin, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import SearchForm from "./SearchForm";

const suggestedSearches = [
  { industry: "Plumbers", location: "Cape Town, South Africa" },
  { industry: "Restaurants", location: "London, UK" },
  { industry: "Real Estate Agents", location: "Dubai, UAE" },
  { industry: "Marketing Agencies", location: "New York, USA" },
  { industry: "Dentists", location: "Sydney, Australia" },
  { industry: "Web Developers", location: "Berlin, Germany" },
];

interface PremiumSearchSectionProps {
  onSearch?: (industry: string, location: string) => void;
  isLoading?: boolean;
}

const PremiumSearchSection = ({ onSearch, isLoading = false }: PremiumSearchSectionProps) => {
  const [selectedSuggestion, setSelectedSuggestion] = useState<{
    industry: string;
    location: string;
  } | null>(null);

  const handleSuggestionClick = (suggestion: { industry: string; location: string }) => {
    setSelectedSuggestion(suggestion);
  };

  return (
    <section id="search-section" className="relative overflow-hidden bg-gradient-to-b from-background to-blue-50/5 py-20 md:py-32">
      {/* Background accents */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-1/2 h-80 w-80 rounded-full bg-blue-500/5 blur-3xl" />
        <div className="absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-blue-500/5 blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          viewport={{ once: true }}
          className="mb-12 space-y-4 text-center"
        >
          <h2 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Find businesses you can help
          </h2>
          <p className="mx-auto max-w-2xl text-lg text-foreground/70">
            Search real businesses by industry and location, then discover opportunities to offer your services.
          </p>
        </motion.div>

        {/* Search Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          viewport={{ once: true }}
          className="mb-12 rounded-2xl border border-border/40 bg-background/60 p-8 backdrop-blur-sm shadow-xl"
        >
          <SearchForm onSearch={onSearch} isLoading={isLoading} />
        </motion.div>

        {/* Workflow steps */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          viewport={{ once: true }}
          className="mb-16 grid gap-6 sm:grid-cols-3"
        >
          {[
            {
              icon: Search,
              title: "Discover",
              description: "Search businesses by industry and location",
            },
            {
              icon: TrendingUp,
              title: "Analyse",
              description: "Get verified data, ratings, and contact info",
            },
            {
              icon: MapPin,
              title: "Reach out",
              description: "Create personalised pitches and contact them",
            },
          ].map((step, i) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="flex flex-col items-center space-y-3 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-950">
                  <Icon className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="font-semibold text-foreground">{step.title}</h3>
                <p className="text-sm text-foreground/60">{step.description}</p>
                {i < 2 && (
                  <div className="hidden h-px w-full bg-border/50 sm:block sm:absolute sm:right-0 sm:top-1/2 sm:w-12 sm:-translate-y-1/2" />
                )}
              </div>
            );
          })}
        </motion.div>

        {/* Suggested searches */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          viewport={{ once: true }}
          className="space-y-4"
        >
          <h3 className="text-center text-sm font-semibold text-foreground/70">
            Try a suggested search:
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {suggestedSearches.map((suggestion) => (
              <motion.button
                key={`${suggestion.industry}-${suggestion.location}`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleSuggestionClick(suggestion)}
                className="rounded-lg border border-border/40 bg-background/50 p-4 text-left transition-all hover:border-blue-400/50 hover:bg-blue-50/10 dark:hover:bg-blue-950/10"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 h-5 w-5 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
                    <div className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{suggestion.industry}</p>
                    <p className="text-sm text-foreground/60">{suggestion.location}</p>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </motion.div>

        {/* Search credits info */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          viewport={{ once: true }}
          className="mt-12 rounded-lg border border-green-200/50 bg-green-50/50 p-4 text-center dark:border-green-900/30 dark:bg-green-950/20"
        >
          <p className="text-sm text-green-900 dark:text-green-200">
            <span className="font-semibold">Free tier includes:</span> Up to 100 searches per month with full business data export and CSV download.
          </p>
        </motion.div>
      </div>
    </section>
  );
};

export default PremiumSearchSection;
