import { useState } from "react";
import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import SearchForm from "@/components/SearchForm";
import LeadPreview from "@/components/LeadPreview";
import ResultsTable, { Lead } from "@/components/ResultsTable";
import PricingModal from "@/components/PricingModal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { DollarSign } from "lucide-react";

// Mock data generator
const generateMockLeads = (industry: string, location: string): Lead[] => {
  const businesses = [
    "Quick Fix", "Premium", "Elite", "Professional", "Local", "Expert", "Quality", "Best",
  ];
  const types = {
    plumber: "Plumbing Services",
    salon: "Beauty Salon",
    electrician: "Electrical Services",
    restaurant: "Restaurant",
    cafe: "Coffee Shop",
  };

  const businessType = types[industry.toLowerCase() as keyof typeof types] || industry;

  return Array.from({ length: 8 }, (_, i) => ({
    name: `${businesses[i % businesses.length]} ${businessType}`,
    address: `${100 + i * 15} Main Street, ${location}, ${5600 + i}`,
    phone: `043 ${Math.floor(Math.random() * 900 + 100)} ${Math.floor(Math.random() * 9000 + 1000)}`,
    hasWebsite: Math.random() > 0.6,
  }));
};

const Index = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const { toast } = useToast();

  const handleSearch = async (industry: string, location: string) => {
    setIsLoading(true);
    
    // Simulate API call
    setTimeout(() => {
      const mockLeads = generateMockLeads(industry, location);
      setLeads(mockLeads);
      setIsLoading(false);
      
      toast({
        title: "Search Complete",
        description: `Found ${mockLeads.length} businesses in ${location}`,
      });
    }, 1500);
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
