import { useState } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import SearchForm from "@/components/SearchForm";
import LeadPreview from "@/components/LeadPreview";
import ResultsTable, { Lead } from "@/components/ResultsTable";
import PricingModal from "@/components/PricingModal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Sparkles } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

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
  const { toast } = useToast();

  const handleSearch = async (industry: string, location: string) => {
    setIsLoading(true);

    try {
      const url = `${API_URL}/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}`;

      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer mock-user",
        },
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data: SearchResponse = await res.json();

      const transformedLeads: Lead[] = data.results.map((business) => ({
        name: business.business_name,
        address: business.address ?? "",
        phone: business.phone ?? "",
        website: business.website ?? null,
        email: business.email ?? null,
        hasWebsite: business.has_website,
        rating: business.rating ?? null,
        reviewCount: business.review_count ?? null,
      }));

      setLeads(transformedLeads);

      toast({
        title: "Search complete",
        description: `Found ${data.count} businesses in ${location}`,
      });
    } catch (error) {
      console.error("Error during search:", error);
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
      ...leads.map((lead) => [
        lead.name,
        lead.phone,
        lead.email ?? "",
        lead.website ?? "",
        lead.address,
        lead.rating ?? "",
        lead.reviewCount ?? "",
        lead.hasWebsite ? "Yes" : "No",
      ]),
    ]
      .map((row) => row.map((v) => `"${v}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "leads.csv";
    a.click();

    toast({
      title: "Exported",
      description: "Your leads have been saved to CSV",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <Hero />

      <div className="container mx-auto max-w-5xl px-4 py-10">
        <SearchForm onSearch={handleSearch} isLoading={isLoading} />
      </div>

      {leads.length === 0 && !isLoading && (
        <>
          <LeadPreview />
          <div className="container mx-auto max-w-4xl px-4 mt-16 mb-20 text-center">
            <p className="text-muted-foreground text-sm mb-4">
              Ready to start closing AI automation deals?
            </p>
            <Button onClick={() => setPricingOpen(true)} variant="outline" className="gap-2" size="sm">
              <Sparkles className="h-4 w-4" />
              View pricing plans
            </Button>
          </div>
        </>
      )}

      <ResultsTable leads={leads} onExportCSV={handleExportCSV} />

      {leads.length > 0 && (
        <div className="container mx-auto max-w-6xl px-4 mb-16 text-center">
          <p className="text-sm text-muted-foreground mb-4">
            Unlock more leads and close more automation deals
          </p>
          <Button onClick={() => setPricingOpen(true)} size="default" className="gap-2">
            <Sparkles className="h-4 w-4" />
            View pricing plans
          </Button>
        </div>
      )}

      <PricingModal open={pricingOpen} onOpenChange={setPricingOpen} />
    </div>
  );
};

export default Index;
