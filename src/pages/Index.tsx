import { useState } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import SearchForm from "@/components/SearchForm";
import LeadPreview from "@/components/LeadPreview";
import ResultsTable, { Lead } from "@/components/ResultsTable";
import PricingModal from "@/components/PricingModal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface SearchBusiness {
  name: string;
  address: string;
  phone: string;
  has_website: boolean;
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
      console.log('Calling search API with:', { industry, location });
      
      const { data, error } = await supabase.functions.invoke('search', {
        body: {},
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }).then(async (response) => {
        // Construct URL with query parameters
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}`;
        
        const res = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        
        const data = await res.json();
        return { data, error: null };
      });

      if (error) {
        console.error('Error fetching leads:', error);
        toast({
          title: "Search Failed",
          description: "Unable to fetch businesses. Please try again.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      console.log('Search results:', data);

      // Transform API response to match Lead interface
      const searchData = data as SearchResponse;

      const transformedLeads: Lead[] = searchData.results.map((business) => ({
        name: business.name,
        address: business.address,
        phone: business.phone,
        hasWebsite: business.has_website,
      }));

      setLeads(transformedLeads);
      
      toast({
        title: "Search Complete",
        description: `Found ${searchData.count} businesses in ${location}`,
      });
    } catch (error) {
      console.error('Error during search:', error);
      toast({
        title: "Search Failed",
        description: "Unable to fetch businesses. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCSV = () => {
    const csv = [
      ["Business Name", "Address", "Phone", "Website Status"],
      ...leads.map((lead) => [
        lead.name,
        lead.address,
        lead.phone,
        lead.hasWebsite ? "Has website" : "No website",
      ]),
    ]
      .map((row) => row.join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "leads.csv";
    a.click();

    toast({
      title: "Export Successful",
      description: "Your leads have been exported to CSV",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <Hero />
      <SearchForm onSearch={handleSearch} isLoading={isLoading} />
      <LeadPreview />
      
      {leads.length === 0 && (
        <div className="container mx-auto max-w-4xl px-4 mt-16 text-center">
          <div className="space-y-4">
            <p className="text-muted-foreground">
              Enter an industry and location above to discover businesses without websites
            </p>
            <Button
              onClick={() => setPricingOpen(true)}
              variant="outline"
              className="gap-2 bg-blue-600/5 "
            >
              <div className="h-4 w-4" />
              View Pricing Plans
            </Button>
          </div>
        </div>
      )}

      <ResultsTable leads={leads} onExportCSV={handleExportCSV} />

      {leads.length > 0 && (
        <div className="container mx-auto max-w-6xl px-4 mb-12 text-center">
          <Button onClick={() => setPricingOpen(true)} size="lg" className="gap-2">
            <div className="h-5 w-5" />
            Buy Full List & Unlock More Leads
          </Button>
        </div>
      )}

      <PricingModal open={pricingOpen} onOpenChange={setPricingOpen} />
    </div>
  );
};

export default Index;
