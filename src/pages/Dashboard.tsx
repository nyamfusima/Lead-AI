import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import SearchForm from "@/components/SearchForm";
import { Lead } from "@/components/ResultsTable";
import ZapierExportModal from "@/components/ZapierExportModal";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { LogOut, Save, Trash2, FileSpreadsheet } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface SavedLead {
  id: string;
  business_name: string;
  phone: string;
  email: string | null;
  website: string | null;
  address: string | null;
  has_website: boolean;
  created_at: string;
}

interface DemoUser {
  id: string;
  email: string;
}

interface DemoProfile {
  full_name: string | null;
}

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

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<DemoUser | null>(null);
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [searchResults, setSearchResults] = useState<Lead[]>([]);
  const [savedLeads, setSavedLeads] = useState<SavedLead[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingLeads, setIsLoadingLeads] = useState(true);
  const [showExportModal, setShowExportModal] = useState(false);

  useEffect(() => {
    // Demo mode - set a mock user for demo purposes
    setUser({ id: 'demo-user', email: 'demo@example.com' });
    setProfile({ full_name: 'Demo User' });
    setIsLoadingLeads(false);
  }, []);

  const fetchSavedLeads = async () => {
    setIsLoadingLeads(true);
    const { data, error } = await supabase
      .from('leads')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching leads:', error);
      toast({
        title: "Error",
        description: "Failed to load saved leads",
        variant: "destructive",
      });
    } else {
      setSavedLeads(data || []);
    }
    setIsLoadingLeads(false);
  };

  const handleLogout = () => {
    navigate("/");
  };

  const handleSearch = async (industry: string, location: string) => {
    setIsLoading(true);
    
    try {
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
      
      const data = (await res.json()) as SearchResponse;
      
      const transformedLeads: Lead[] = data.results.map((business) => ({
        name: business.name,
        address: business.address,
        phone: business.phone,
        hasWebsite: business.has_website,
      }));

      setSearchResults(transformedLeads);
      
      toast({
        title: "Search Complete",
        description: `Found ${data.count} businesses in ${location}`,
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

  const handleSaveLead = async (lead: Lead) => {
    // Demo mode - just show a toast
    toast({
      title: "Demo Mode",
      description: "Lead saving is disabled in demo mode",
    });
  };

  const handleDeleteLead = async (id: string) => {
    // Demo mode - just show a toast
    toast({
      title: "Demo Mode",
      description: "Lead deletion is disabled in demo mode",
    });
  };

  const firstName = profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there';

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-primary">Webwise LeadFinder</h1>
          <Button onClick={handleLogout} variant="outline" className="gap-2">
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h2 className="text-3xl font-bold mb-2">
            Hey {firstName}, welcome back 👋
          </h2>
          <p className="text-muted-foreground mb-8">
            Search for businesses and save leads to your list
          </p>

          <Tabs defaultValue="search" className="space-y-6">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="search">Search Leads</TabsTrigger>
              <TabsTrigger value="saved">My Leads ({savedLeads.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="search" className="space-y-6">
              <SearchForm onSearch={handleSearch} isLoading={isLoading} />

              {searchResults.length > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-4"
                >
                  <div className="flex justify-end">
                    <Button
                      onClick={() => setShowExportModal(true)}
                      variant="outline"
                      className="gap-2"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Export to Google Sheets
                    </Button>
                  </div>
                  <Card className="overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Business Name</TableHead>
                          <TableHead>Phone</TableHead>
                          <TableHead>Address</TableHead>
                          <TableHead>Website</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {searchResults.map((lead, index) => (
                          <motion.tr
                            key={index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.05 }}
                            className="group"
                          >
                            <TableCell className="font-medium">{lead.name}</TableCell>
                            <TableCell>{lead.phone}</TableCell>
                            <TableCell className="max-w-xs truncate">{lead.address}</TableCell>
                            <TableCell>
                              {lead.hasWebsite ? (
                                <span className="text-green-600 font-medium">Has website</span>
                              ) : (
                                <span className="text-red-600 font-medium">No website</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                onClick={() => handleSaveLead(lead)}
                                size="sm"
                                variant="outline"
                                className="gap-2"
                              >
                                <Save className="h-4 w-4" />
                                Save
                              </Button>
                            </TableCell>
                          </motion.tr>
                        ))}
                      </TableBody>
                    </Table>
                  </Card>
                </motion.div>
              )}
            </TabsContent>

            <TabsContent value="saved">
              {isLoadingLeads ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
              ) : savedLeads.length === 0 ? (
                <Card className="p-12 text-center">
                  <p className="text-muted-foreground">
                    No saved leads yet. Start searching to find businesses!
                  </p>
                </Card>
              ) : (
                <Card className="overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Business Name</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Address</TableHead>
                        <TableHead>Website</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {savedLeads.map((lead, index) => (
                        <motion.tr
                          key={lead.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: index * 0.05 }}
                        >
                          <TableCell className="font-medium">{lead.business_name}</TableCell>
                          <TableCell>{lead.phone}</TableCell>
                          <TableCell className="max-w-xs truncate">
                            {lead.address || 'N/A'}
                          </TableCell>
                          <TableCell>
                            {lead.has_website ? (
                              <span className="text-green-600 font-medium">Has website</span>
                            ) : (
                              <span className="text-red-600 font-medium">No website</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              onClick={() => handleDeleteLead(lead.id)}
                              size="sm"
                              variant="destructive"
                              className="gap-2"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </Button>
                          </TableCell>
                        </motion.tr>
                      ))}
                    </TableBody>
                  </Table>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>

      <ZapierExportModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        leads={searchResults}
      />
    </div>
  );
};

export default Dashboard;
