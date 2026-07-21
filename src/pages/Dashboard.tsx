import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BorderBeam } from "@/components/ui/border-beam";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import SearchForm from "@/components/SearchForm";
import ZapierExportModal from "@/components/ZapierExportModal";
import ScriptModal, { ScriptLead } from "@/components/ScriptModal";
import ReviewsModal from "@/components/ReviewsModal";
import WhatsAppModal from "@/components/WhatsAppModal";
import LeadFilters, { LeadFilterState, defaultLeadFilters, applyLeadFilters } from "@/components/LeadFilters";
import LeadCard from "@/components/LeadCard";
import { useToast } from "@/hooks/use-toast";
import { Lead } from "@/components/ResultsTable";
import {
  Bot,
  Search,
  Bookmark,
  Download,
  Trash2,
  Save,
  FileSpreadsheet,
  Globe,
  ArrowUpRight,
  PhoneCall,
  LayoutDashboard,
  ExternalLink,
  Star,
  Mail,
  Phone,
  Frown,
  MessageCircle,
  LogOut,
  Gift,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { API_URL } from "@/lib/api";
import ReferralWidget from "@/components/ReferralWidget";
import { ToastAction } from "@/components/ui/toast";
import { attributeFromCookie } from "@/lib/attribution";
import { referralToastDue, markReferralToastShown } from "@/lib/referral";

const STORAGE_KEY = "autoreach_saved_leads";

interface SavedLead extends Lead {
  id: string;
  savedAt: string;
  industry?: string;
  location?: string;
}

interface SearchBusiness {
  place_id?: string | null;
  business_name: string;
  address: string | null;
  phone: string | null;
  phone_intl?: string | null;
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

type NavTab = "overview" | "search" | "saved";

// ─── Sidebar ────────────────────────────────────────────────────────────────

const navItems: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "search", label: "Search Leads", icon: Search },
  { id: "saved", label: "Saved Leads", icon: Bookmark },
];

function StarRating({ rating, reviewCount }: { rating?: number | null; reviewCount?: number | null }) {
  if (!rating) return <span className="text-xs text-muted-foreground">N/A</span>;
  const color =
    rating >= 4.5 ? "text-green-500" :
    rating >= 4.0 ? "text-amber-500" :
    "text-muted-foreground";
  return (
    <div className="flex items-center gap-1">
      <Star className={`h-3.5 w-3.5 fill-current ${color}`} />
      <span className={`text-sm font-semibold ${color}`}>{rating.toFixed(1)}</span>
      {reviewCount != null && (
        <span className="text-xs text-muted-foreground">({reviewCount.toLocaleString()})</span>
      )}
    </div>
  );
}

function Sidebar({
  active,
  onNav,
  savedCount,
}: {
  active: NavTab;
  onNav: (t: NavTab) => void;
  savedCount: number;
}) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };
  return (
    <aside className="hidden md:flex flex-col w-56 shrink-0 border-r bg-card min-h-screen sticky top-0 h-screen">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
          <Bot className="h-4 w-4" />
        </div>
        <div className="leading-none">
          <p className="text-sm font-bold">AutoReach</p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Dashboard</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onNav(id)}
            className={cn(
              "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active === id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">{label}</span>
            {id === "saved" && savedCount > 0 && (
              <Badge
                variant={active === id ? "outline" : "secondary"}
                className="h-5 px-1.5 text-[10px]"
              >
                {savedCount}
              </Badge>
            )}
          </button>
        ))}

        <Link
          to="/referrals"
          className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Gift className="h-4 w-4 shrink-0" />
          <span className="flex-1 text-left">Referrals</span>
        </Link>
      </nav>

      {/* Invite widget */}
      <div className="px-3 pb-1">
        <ReferralWidget />
      </div>

      {/* Footer */}
      <div className="px-3 py-4 border-t space-y-1">
        {user?.email && (
          <p className="px-3 pb-1 text-[11px] text-muted-foreground truncate" title={user.email}>
            {user.email}
          </p>
        )}
        <Link to="/">
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground text-xs">
            <ExternalLink className="h-3.5 w-3.5" />
            Back to landing
          </Button>
        </Link>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2 text-muted-foreground text-xs hover:text-destructive"
          onClick={handleSignOut}
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </Button>
      </div>
    </aside>
  );
}

// ─── Stat card ───────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  beam,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  beam?: { colorFrom: string; colorTo: string };
}) {
  return (
    <Card className="relative overflow-hidden transition-shadow hover:shadow-lg hover:shadow-brand/5">
      {beam && <BorderBeam size={160} duration={12} colorFrom={beam.colorFrom} colorTo={beam.colorTo} />}
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </CardTitle>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
          <Icon className="h-4 w-4" />
        </span>
      </CardHeader>
      <CardContent>
        <p className="bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-4xl font-bold text-transparent">
          {value}
        </p>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </CardContent>
    </Card>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────────

const Dashboard = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [searchResults, setSearchResults] = useState<Lead[]>([]);
  const [savedLeads, setSavedLeads] = useState<SavedLead[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [lastQuery, setLastQuery] = useState<{ industry: string; location: string } | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [sessionSearchCount, setSessionSearchCount] = useState(0);
  const [scriptLead, setScriptLead] = useState<ScriptLead | null>(null);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [reviewsLead, setReviewsLead] = useState<ScriptLead | null>(null);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [whatsappLead, setWhatsappLead] = useState<ScriptLead | null>(null);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [filters, setFilters] = useState<LeadFilterState>(defaultLeadFilters);

  const filteredResults = applyLeadFilters(searchResults, filters);

  const toScriptLead = (lead: Lead): ScriptLead => ({
    name: lead.name,
    placeId: lead.placeId,
    phone: lead.phone,
    phoneIntl: lead.phoneIntl,
    industry: lastQuery?.industry,
    location: lastQuery?.location,
  });

  const openScript = (lead: Lead) => {
    setScriptLead(toScriptLead(lead));
    setScriptOpen(true);
  };

  const openReviews = (lead: Lead) => {
    setReviewsLead(toScriptLead(lead));
    setReviewsOpen(true);
  };

  const openWhatsApp = (lead: Lead) => {
    setWhatsappLead(toScriptLead(lead));
    setWhatsappOpen(true);
  };

  // Attribute this user from their first-touch cookie (referral or affiliate)
  // — covers OAuth signups and anything the signup trigger missed. Idempotent.
  useEffect(() => {
    attributeFromCookie();
  }, []);

  // Success-moment referral nudge — dismissable, at most once per 24h across
  // all triggers (lead search, export, outreach generation).
  const fireReferralToast = useCallback(() => {
    if (!referralToastDue()) return;
    markReferralToastShown();
    toast({
      title: "Enjoying AutoReach? Invite & earn R10",
      description: "Share your link and earn R10 credit for every signup that converts. They get 20% off.",
      action: (
        <ToastAction altText="Open referrals" onClick={() => navigate("/referrals")}>
          Invite
        </ToastAction>
      ),
    });
  }, [toast, navigate]);

  // Load saved leads from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSavedLeads(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  const persistLeads = useCallback((leads: SavedLead[]) => {
    setSavedLeads(leads);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(leads));
  }, []);

  const handleSearch = async (industry: string, location: string) => {
    setIsSearching(true);
    setLastQuery({ industry, location });

    try {
      const url = `${API_URL}/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}&limit=40`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer mock-user",
        },
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw new Error(detail?.detail || `The server returned an error (${res.status}).`);
      }

      const data: SearchResponse = await res.json();

      const leads: Lead[] = data.results.map((b) => ({
        name: b.business_name,
        address: b.address ?? "",
        phone: b.phone ?? "",
        website: b.website ?? null,
        email: b.email ?? null,
        hasWebsite: b.has_website,
        rating: b.rating ?? null,
        reviewCount: b.review_count ?? null,
        placeId: b.place_id ?? null,
        phoneIntl: b.phone_intl ?? null,
      }));

      setSearchResults(leads);
      setSessionSearchCount((c) => c + 1);
      setActiveTab("search");

      toast({
        title: "Search complete",
        description: `Found ${data.count} businesses in ${location}`,
      });
      fireReferralToast();
    } catch (err) {
      console.error(err);
      const isNetwork = err instanceof TypeError; // fetch rejected (offline / CORS / no response)
      toast({
        title: "Search failed",
        description: isNetwork
          ? "Couldn't reach the server. It may have timed out. Please try again."
          : err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleSaveLead = (lead: Lead) => {
    const alreadySaved = savedLeads.some(
      (s) => s.name === lead.name && s.phone === lead.phone,
    );
    if (alreadySaved) {
      toast({ description: "Already in saved leads" });
      return;
    }
    const newLead: SavedLead = {
      ...lead,
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      industry: lastQuery?.industry,
      location: lastQuery?.location,
    };
    persistLeads([newLead, ...savedLeads]);
    toast({ description: `Saved "${lead.name}"` });
  };

  const handleDeleteLead = (id: string) => {
    persistLeads(savedLeads.filter((l) => l.id !== id));
    toast({ description: "Lead removed" });
  };

  const downloadCSV = (rows: (string | number | null | undefined)[][], filename: string) => {
    const csv = rows.map((r) => r.map((v) => `"${v ?? ""}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = filename;
    a.click();
    toast({ description: `Exported ${filename}` });
    fireReferralToast();
  };

  const handleExportCSV = () => {
    downloadCSV(
      [
        ["Business Name", "Phone", "Email", "Website", "Address", "Rating", "Reviews", "Has Website", "Industry", "Location", "Saved At"],
        ...savedLeads.map((l) => [
          l.name, l.phone, l.email, l.website, l.address,
          l.rating, l.reviewCount,
          l.hasWebsite ? "Yes" : "No",
          l.industry, l.location,
          new Date(l.savedAt).toLocaleDateString(),
        ]),
      ],
      "saved_leads.csv",
    );
  };

  const handleExportSearchCSV = () => {
    downloadCSV(
      [
        ["Business Name", "Phone", "Email", "Website", "Address", "Rating", "Reviews", "Has Website"],
        ...searchResults.map((l) => [
          l.name, l.phone, l.email, l.website, l.address,
          l.rating, l.reviewCount,
          l.hasWebsite ? "Yes" : "No",
        ]),
      ],
      "search_results.csv",
    );
  };

  const highOpportunity = savedLeads.filter((l) => !l.hasWebsite).length;

  // ── Overview ──────────────────────────────────────────────────────────────

  const OverviewTab = () => (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-b from-foreground to-muted-foreground bg-clip-text text-transparent">
          Good to have you back
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Here's a snapshot of your prospecting activity</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        <StatCard
          label="Saved Leads"
          value={savedLeads.length}
          sub="stored in browser"
          icon={Bookmark}
          beam={{ colorFrom: "#0080ff", colorTo: "#66b3ff" }}
        />
        <StatCard
          label="High Opportunity"
          value={highOpportunity}
          sub="no website detected"
          icon={ArrowUpRight}
          beam={{ colorFrom: "#f59e0b", colorTo: "#ef4444" }}
        />
        <StatCard
          label="Searches this session"
          value={sessionSearchCount}
          sub="since page load"
          icon={Search}
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Quick search */}
        <Card className="p-6">
          <h3 className="font-semibold mb-1">Quick search</h3>
          <p className="text-sm text-muted-foreground mb-4">Find your next automation client</p>
          <SearchForm onSearch={handleSearch} isLoading={isSearching} />
        </Card>

        {/* Recent saved */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold">Recent saves</h3>
              <p className="text-sm text-muted-foreground">Last 5 saved leads</p>
            </div>
            {savedLeads.length > 0 && (
              <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={handleExportCSV}>
                <Download className="h-3.5 w-3.5" />
                CSV
              </Button>
            )}
          </div>
          {savedLeads.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No leads saved yet. Run a search and save some.
            </p>
          ) : (
            <ul className="space-y-2">
              {savedLeads.slice(0, 5).map((lead) => (
                <li key={lead.id} className="flex items-center justify-between text-sm py-2 border-b last:border-0">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{lead.name}</p>
                    <p className="text-xs text-muted-foreground">{lead.location}</p>
                  </div>
                  {lead.hasWebsite ? (
                    <Badge variant="outline" className="shrink-0 text-xs gap-1">
                      <Globe className="h-3 w-3" />Has site
                    </Badge>
                  ) : (
                    <Badge className="shrink-0 text-xs gap-1 bg-amber-500/10 text-amber-600 border-amber-200 hover:bg-amber-500/20">
                      <Globe className="h-3 w-3" />High opp
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </motion.div>
  );

  // ── Search tab ────────────────────────────────────────────────────────────

  const SearchTab = () => (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Search leads</h1>
        <p className="text-sm text-muted-foreground mt-1">Find businesses by industry and city</p>
      </div>

      <SearchForm onSearch={handleSearch} isLoading={isSearching} />

      {searchResults.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="mt-8"
        >
          <LeadFilters value={filters} onChange={setFilters} total={searchResults.length} shown={filteredResults.length} />

          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-medium">{filteredResults.length} results</p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs"
                onClick={handleExportSearchCSV}
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs"
                onClick={() => setShowExportModal(true)}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Google Sheets
              </Button>
            </div>
          </div>

          {/* Mobile: stacked cards */}
          <div className="space-y-3 md:hidden">
            {filteredResults.length === 0 ? (
              <Card className="py-10 text-center text-sm text-muted-foreground">
                No leads match these filters.
              </Card>
            ) : (
              filteredResults.map((lead, i) => (
                <LeadCard
                  key={i}
                  lead={lead}
                  index={i}
                  onViewReviews={() => openReviews(lead)}
                  onWhatsApp={() => openWhatsApp(lead)}
                  onGenerateScript={() => openScript(lead)}
                  onSave={() => handleSaveLead(lead)}
                />
              ))
            )}
          </div>

          {/* Desktop: table */}
          <Card className="hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="font-semibold">Business</TableHead>
                  <TableHead className="font-semibold">
                    <span className="flex items-center gap-1.5"><PhoneCall className="h-3.5 w-3.5" />Phone</span>
                  </TableHead>
                  <TableHead className="font-semibold">
                    <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />Email</span>
                  </TableHead>
                  <TableHead className="font-semibold">
                    <span className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" />Website</span>
                  </TableHead>
                  <TableHead className="font-semibold">
                    <span className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5" />Rating</span>
                  </TableHead>
                  <TableHead className="font-semibold">Opportunity</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredResults.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                      No leads match these filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredResults.map((lead, i) => (
                  <motion.tr
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2, delay: i * 0.04 }}
                    className="border-b hover:bg-muted/30 transition-colors"
                  >
                    <TableCell className="font-medium py-3">{lead.name}</TableCell>
                    <TableCell className="text-sm py-3">
                      {lead.phone ? (
                        <a href={`tel:${lead.phone}`} className="hover:text-primary">{lead.phone}</a>
                      ) : "N/A"}
                    </TableCell>
                    <TableCell className="text-sm py-3">
                      {lead.email ? (
                        <a href={`mailto:${lead.email}`} className="hover:text-primary flex items-center gap-1 text-xs max-w-[180px]">
                          <Mail className="h-3 w-3 shrink-0" /><span className="min-w-0 truncate">{lead.email}</span>
                        </a>
                      ) : <span className="text-muted-foreground text-xs">N/A</span>}
                    </TableCell>
                    <TableCell className="text-sm py-3">
                      {lead.website ? (
                        <a href={lead.website} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1 text-primary hover:underline text-xs max-w-[140px] truncate">
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          {lead.website.replace(/^https?:\/\/(www\.)?/, "")}
                        </a>
                      ) : <span className="text-muted-foreground text-xs">No website</span>}
                    </TableCell>
                    <TableCell className="py-3">
                      <StarRating rating={lead.rating} reviewCount={lead.reviewCount} />
                    </TableCell>
                    <TableCell className="py-3">
                      {lead.hasWebsite ? (
                        <Badge variant="outline" className="gap-1 text-xs text-muted-foreground">
                          <Globe className="h-3 w-3" />Has site
                        </Badge>
                      ) : (
                        <Badge className="gap-1 text-xs bg-amber-500/10 text-amber-600 border-amber-200 hover:bg-amber-500/20">
                          <Globe className="h-3 w-3" />High opp
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="icon" variant="outline" title="View negative reviews"
                          className="h-8 w-8 border-amber-300 text-amber-600 hover:bg-amber-50"
                          onClick={() => openReviews(lead)}
                        >
                          <Frown className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon" variant="outline" title="WhatsApp message"
                          className="h-8 w-8 border-[#25D366]/50 text-[#128C7E] hover:bg-[#25D366]/10"
                          onClick={() => openWhatsApp(lead)}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon" variant="outline" title="Cold-call script"
                          className="h-8 w-8 border-brand/40 text-brand hover:bg-brand/5"
                          onClick={() => openScript(lead)}
                        >
                          <Phone className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon" variant="default" title="Save lead"
                          className="h-8 w-8"
                          onClick={() => handleSaveLead(lead)}
                        >
                          <Save className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </motion.tr>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </motion.div>
      )}
    </motion.div>
  );

  // ── Saved tab ─────────────────────────────────────────────────────────────

  const SavedTab = () => (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Saved leads</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {savedLeads.length} leads · stored locally in your browser
          </p>
        </div>
        {savedLeads.length > 0 && (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={handleExportCSV}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-xs"
              onClick={() => setShowExportModal(true)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Google Sheets
            </Button>
          </div>
        )}
      </div>

      {savedLeads.length === 0 ? (
        <Card className="py-16 text-center">
          <Bookmark className="h-8 w-8 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground text-sm">No saved leads yet.</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3 text-xs gap-1.5"
            onClick={() => setActiveTab("search")}
          >
            <Search className="h-3.5 w-3.5" />
            Go to search
          </Button>
        </Card>
      ) : (
        <>
        {/* Mobile: stacked cards */}
        <div className="space-y-3 md:hidden">
          {savedLeads.map((lead, i) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              index={i}
              subtitle={lead.industry}
              savedAt={lead.savedAt}
              onDelete={() => handleDeleteLead(lead.id)}
            />
          ))}
        </div>

        {/* Desktop: table */}
        <Card className="hidden overflow-hidden md:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="font-semibold">Business</TableHead>
                <TableHead className="font-semibold">
                  <span className="flex items-center gap-1.5"><PhoneCall className="h-3.5 w-3.5" />Phone</span>
                </TableHead>
                <TableHead className="font-semibold">
                  <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />Email</span>
                </TableHead>
                <TableHead className="font-semibold">
                  <span className="flex items-center gap-1.5"><Globe className="h-3.5 w-3.5" />Website</span>
                </TableHead>
                <TableHead className="font-semibold">
                  <span className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5" />Rating</span>
                </TableHead>
                <TableHead className="font-semibold">Opportunity</TableHead>
                <TableHead className="font-semibold">Saved</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {savedLeads.map((lead, i) => (
                <motion.tr
                  key={lead.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: i * 0.04 }}
                  className="border-b hover:bg-muted/30 transition-colors"
                >
                  <TableCell className="font-medium py-3">
                    <div>
                      <p>{lead.name}</p>
                      {lead.industry && (
                        <p className="text-xs text-muted-foreground capitalize">{lead.industry}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm py-3">
                    {lead.phone ? (
                      <a href={`tel:${lead.phone}`} className="hover:text-primary">{lead.phone}</a>
                    ) : "N/A"}
                  </TableCell>
                  <TableCell className="text-sm py-3">
                    {lead.email ? (
                      <a href={`mailto:${lead.email}`} className="hover:text-primary flex items-center gap-1 text-xs max-w-[180px]">
                        <Mail className="h-3 w-3 shrink-0" /><span className="min-w-0 truncate">{lead.email}</span>
                      </a>
                    ) : <span className="text-muted-foreground text-xs">N/A</span>}
                  </TableCell>
                  <TableCell className="text-sm py-3">
                    {lead.website ? (
                      <a href={lead.website} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 text-primary hover:underline text-xs max-w-[140px] truncate">
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        {lead.website.replace(/^https?:\/\/(www\.)?/, "")}
                      </a>
                    ) : <span className="text-muted-foreground text-xs">No website</span>}
                  </TableCell>
                  <TableCell className="py-3">
                    <StarRating rating={lead.rating} reviewCount={lead.reviewCount} />
                  </TableCell>
                  <TableCell className="py-3">
                    {lead.hasWebsite ? (
                      <Badge variant="outline" className="gap-1 text-xs text-muted-foreground">
                        <Globe className="h-3 w-3" />Has site
                      </Badge>
                    ) : (
                      <Badge className="gap-1 text-xs bg-amber-500/10 text-amber-600 border-amber-200 hover:bg-amber-500/20">
                        <Globe className="h-3 w-3" />High opp
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground py-3">
                    {new Date(lead.savedAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="py-3 text-right whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteLead(lead.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </motion.tr>
              ))}
            </TableBody>
          </Table>
        </Card>
        </>
      )}
    </motion.div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar active={activeTab} onNav={setActiveTab} savedCount={savedLeads.length} />

      {/* Mobile top bar */}
      <div className="md:hidden flex items-center gap-3 px-4 py-3 border-b w-full fixed top-0 z-40 bg-background">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-b from-brand-foreground to-brand text-white">
          <Bot className="h-3.5 w-3.5" />
        </div>
        <span className="text-sm font-bold">AutoReach</span>
        <div className="flex gap-1 ml-auto">
          {navItems.map(({ id, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={cn(
                "p-2 rounded-md transition-colors",
                activeTab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
          <Link to="/referrals" className="p-2 rounded-md text-muted-foreground transition-colors hover:bg-muted" title="Referrals">
            <Gift className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Main content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 py-8 md:py-10 mt-14 md:mt-0 max-w-6xl w-full mx-auto">
        {activeTab === "overview" && <OverviewTab />}
        {activeTab === "search" && <SearchTab />}
        {activeTab === "saved" && <SavedTab />}
      </main>

      <ZapierExportModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        leads={activeTab === "search" ? searchResults : savedLeads}
      />

      <ScriptModal open={scriptOpen} onOpenChange={setScriptOpen} lead={scriptLead} onGenerated={fireReferralToast} />
      <ReviewsModal open={reviewsOpen} onOpenChange={setReviewsOpen} lead={reviewsLead} />
      <WhatsAppModal open={whatsappOpen} onOpenChange={setWhatsappOpen} lead={whatsappLead} onGenerated={fireReferralToast} />
    </div>
  );
};

export default Dashboard;
