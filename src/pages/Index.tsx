import { useState } from "react";
import Hero from "@/components/Hero";
import SearchForm from "@/components/SearchForm";
import LeadPreview from "@/components/LeadPreview";
import ResultsTable, { Lead } from "@/components/ResultsTable";
import PricingModal from "@/components/PricingModal";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

interface SearchBusiness {
  business_name: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  has_website: boolean;
  rating?: number | null;
  review_count?: number | null;
}

interface SearchResponse {
  count: number;
  results: SearchBusiness[];
}

const Index = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const { toast } = useToast();

  const handleSearch = async (industry: string, location: string) => {
    setIsLoading(true);
    setHasSearched(true);

    try {
      const url = `${API_URL}/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}`;

      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer mock-user",
        },
      });

      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

      const data: SearchResponse = await res.json();

      const transformedLeads: Lead[] = data.results.map((b) => ({
        name: b.business_name,
        address: b.address ?? "",
        phone: b.phone ?? "",
        website: b.website ?? null,
        email: b.email ?? null,
        hasWebsite: b.has_website,
        rating: b.rating ?? null,
        reviewCount: b.review_count ?? null,
      }));

      setLeads(transformedLeads);

      toast({
        title: "Search complete",
        description: `Found ${data.count} businesses in ${location}`,
      });
    } catch (err) {
      console.error("Error during search:", err);
      toast({
        title: "Search failed",
        description: "Unable to fetch businesses. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCSV = () => {
    const csv = [
      ["Business Name", "Phone", "Email", "Website", "Address", "Rating", "Reviews", "Has Website"],
      ...leads.map((l) => [
        l.name, l.phone, l.email ?? "", l.website ?? "", l.address,
        l.rating ?? "", l.reviewCount ?? "", l.hasWebsite ? "Yes" : "No",
      ]),
    ]
      .map((r) => r.map((v) => `"${v}"`).join(","))
      .join("\n");

    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "leads.csv";
    a.click();
    toast({ description: "Leads exported to CSV" });
  };

  return (
    <div className="min-h-screen bg-white">

      {/* ── Hero (dark, full-screen with nav) ─────────────── */}
      <Hero />

      {/* ── Search section ────────────────────────────────── */}
      <section id="search-section" className="bg-black border-t border-white/10">
        <div className="container mx-auto max-w-3xl px-4 py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-10"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3">Free search</p>
            <h2 className="text-3xl md:text-4xl font-bold text-white">
              Find your next client now
            </h2>
            <p className="mt-3 text-gray-400 text-sm">
              Enter an industry and city to pull up live business data.
            </p>
          </motion.div>

          <SearchForm onSearch={handleSearch} isLoading={isLoading} dark />
        </div>
      </section>

      {/* ── Results ───────────────────────────────────────── */}
      {hasSearched && (
        <section className="bg-gray-50 border-t">
          <div className="container mx-auto max-w-7xl px-4 py-12">
            <ResultsTable leads={leads} onExportCSV={handleExportCSV} />

            {leads.length > 0 && (
              <div className="text-center mt-10">
                <p className="text-sm text-muted-foreground mb-4">Want unlimited searches and saved leads?</p>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button
                    onClick={() => setPricingOpen(true)}
                    className="inline-flex items-center gap-2 h-11 rounded-full bg-black px-7 text-sm font-semibold text-white hover:bg-black/80 transition-colors"
                  >
                    <Sparkles className="h-4 w-4" />
                    View pricing
                  </button>
                  <Link to="/dashboard">
                    <button className="inline-flex items-center gap-2 h-11 rounded-full border border-gray-300 px-7 text-sm font-medium text-foreground hover:bg-gray-100 transition-colors">
                      Save these leads
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Features + Who it's for ───────────────────────── */}
      <LeadPreview />

      {/* ── Bottom CTA ────────────────────────────────────── */}
      <section className="bg-black border-t border-white/10" id="pricing">
        <div className="container mx-auto max-w-4xl px-4 py-28 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            {/* gradient blobs for CTA */}
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -mt-16 blur-3xl w-[40rem] h-32 bg-gradient-to-r from-purple-600/40 to-pink-600/40 rounded-full" />
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-4">Get started</p>
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-5">
              Stop hunting for leads.<br />Let data do the work.
            </h2>
            <p className="text-gray-400 max-w-xl mx-auto mb-10">
              Every search returns structured, verified business data. Pick an industry, pick a city, start closing.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" })}
                className="h-12 rounded-full bg-white px-8 text-sm font-semibold text-black hover:bg-white/90 transition-colors"
              >
                Search free leads
              </button>
              <button
                onClick={() => setPricingOpen(true)}
                className="h-12 rounded-full border border-gray-700 px-8 text-sm font-medium text-white hover:bg-white/10 transition-colors"
              >
                View pricing plans
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────── */}
      <footer className="bg-black border-t border-white/10">
        <div className="container mx-auto max-w-6xl px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-gray-600">© 2025 LeadHQ. All rights reserved.</p>
          <div className="flex items-center gap-6 text-sm text-gray-600">
            <a href="#use-cases" className="hover:text-gray-400 transition-colors">Use Cases</a>
            <a href="#features" className="hover:text-gray-400 transition-colors">Features</a>
            <button onClick={() => setPricingOpen(true)} className="hover:text-gray-400 transition-colors">Pricing</button>
            <Link to="/dashboard" className="hover:text-gray-400 transition-colors">Dashboard</Link>
          </div>
        </div>
      </footer>

      <PricingModal open={pricingOpen} onOpenChange={setPricingOpen} />
    </div>
  );
};

export default Index;
