import { useState } from "react";
import Hero from "@/components/Hero";
import SearchForm from "@/components/SearchForm";
import LeadPreview from "@/components/LeadPreview";
import ResultsTable, { Lead } from "@/components/ResultsTable";
import PricingModal from "@/components/PricingModal";
import ScriptModal, { ScriptLead } from "@/components/ScriptModal";
import ReviewsModal from "@/components/ReviewsModal";
import WhatsAppModal from "@/components/WhatsAppModal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles, Bot, Gift, Wallet, Handshake, Percent, Clock, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { API_URL } from "@/lib/api";
import { REFERRER_REWARD, REFERRED_DISCOUNT, REFERRED_TRIAL_DAYS } from "@/lib/referral";
import { AFFILIATE_RATE, AFFILIATE_BONUS } from "@/lib/affiliate";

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

const Index = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastQuery, setLastQuery] = useState<{ industry: string; location: string } | null>(null);
  const [scriptLead, setScriptLead] = useState<ScriptLead | null>(null);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [reviewsLead, setReviewsLead] = useState<ScriptLead | null>(null);
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const [whatsappLead, setWhatsappLead] = useState<ScriptLead | null>(null);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const { toast } = useToast();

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

  const handleSearch = async (industry: string, location: string) => {
    setIsLoading(true);
    setHasSearched(true);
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
        placeId: b.place_id ?? null,
        phoneIntl: b.phone_intl ?? null,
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
    <div className="min-h-screen bg-background text-foreground">

      {/* ── Hero ──────────────────────────────────────────── */}
      <Hero />

      {/* ── Search section ────────────────────────────────── */}
      <section id="search-section" className="relative overflow-hidden border-t border-border bg-muted/30">
        <div className="container mx-auto max-w-3xl px-4 py-20">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-10 text-center"
          >
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand">Free search</p>
            <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Find your next client now
            </h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Enter an industry and city to pull up live business data.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
          >
            <SearchForm onSearch={handleSearch} isLoading={isLoading} />
          </motion.div>
        </div>
      </section>

      {/* ── Results ───────────────────────────────────────── */}
      {hasSearched && (
        <section className="border-t border-border bg-background">
          <div className="container mx-auto max-w-7xl px-4 py-12">
            <ResultsTable leads={leads} onExportCSV={handleExportCSV} onGenerateScript={openScript} onViewReviews={openReviews} onWhatsApp={openWhatsApp} />

            {leads.length > 0 && (
              <div className="mt-10 text-center">
                <p className="mb-4 text-sm text-muted-foreground">Want unlimited searches and saved leads?</p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <Button variant="gradient" size="lg" className="rounded-full" onClick={() => setPricingOpen(true)}>
                    <Sparkles className="h-4 w-4" />
                    View pricing
                  </Button>
                  <Link to="/dashboard">
                    <Button variant="outline" size="lg" className="rounded-full">
                      Save these leads
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── Features + Who it's for ───────────────────────── */}
      <LeadPreview />

      {/* ── Refer & earn ──────────────────────────────────── */}
      <section id="refer" className="border-t border-border bg-background">
        <div className="container mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mb-12 text-center"
          >
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-brand">Refer &amp; earn</p>
            <h2 className="bg-gradient-to-b from-foreground via-foreground/90 to-muted-foreground bg-clip-text text-3xl font-bold tracking-tight text-transparent md:text-4xl">
              Love AutoReach? Get paid to share it
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
              Two ways to earn: invite a friend for account credit, or promote AutoReach to your audience for recurring
              commission.
            </p>
          </motion.div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Referral */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <Card className="flex h-full flex-col p-6 sm:p-7">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
                  <Gift className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-bold">Invite friends</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Share your link and earn credit every time someone you invite upgrades.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm">
                  <li className="flex items-start gap-2">
                    <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <span><span className="font-semibold">R{REFERRER_REWARD} account credit</span> for you, per conversion</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>
                      They get <span className="font-semibold">{REFERRED_DISCOUNT}% off</span> + a{" "}
                      {REFERRED_TRIAL_DAYS} day extended trial
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>No cap, invite as many as you like</span>
                  </li>
                </ul>
                <div className="mt-6 pt-2">
                  <Link to="/referrals">
                    <Button variant="gradient" className="w-full gap-2">
                      Get your referral link
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </Card>
            </motion.div>

            {/* Affiliate */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              <Card className="flex h-full flex-col p-6 sm:p-7">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b from-brand-foreground to-brand text-white shadow-lg shadow-brand/25">
                  <Handshake className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-bold">Become an affiliate</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Got an audience? Promote AutoReach and earn recurring income on every customer.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm">
                  <li className="flex items-start gap-2">
                    <Percent className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <span><span className="font-semibold">{AFFILIATE_RATE}% recurring</span> commission, for the customer's lifetime</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <span><span className="font-semibold">R{AFFILIATE_BONUS} bonus</span> for every sale</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>90 day cookie, so you get credit even for later signups</span>
                  </li>
                </ul>
                <div className="mt-6 pt-2">
                  <Link to="/affiliates">
                    <Button variant="outline" className="w-full gap-2">
                      Apply to join
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-border bg-muted/30" id="pricing">
        {/* brand glow */}
        <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[42rem] max-w-full -translate-x-1/2 rounded-[50%] bg-brand/10 blur-3xl" />
        <div className="container relative mx-auto max-w-4xl px-4 py-28 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-brand">Get started</p>
            <h2 className="mb-5 bg-gradient-to-b from-foreground via-foreground/90 to-muted-foreground bg-clip-text text-4xl font-bold tracking-tight text-transparent md:text-5xl">
              Stop hunting for leads.<br />Let data do the work.
            </h2>
            <p className="mx-auto mb-10 max-w-xl text-muted-foreground">
              Every search returns structured, verified business data. Pick an industry, pick a city, start closing.
            </p>
            <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button
                variant="gradient"
                size="lg"
                onClick={() => document.getElementById("search-section")?.scrollIntoView({ behavior: "smooth" })}
              >
                Search free leads
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="lg" onClick={() => setPricingOpen(true)}>
                View pricing plans
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────── */}
      <footer className="border-t border-border bg-background">
        <div className="container mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white">
              <Bot className="h-4 w-4" />
            </div>
            <p className="text-sm text-muted-foreground">© 2025 AutoReach. All rights reserved.</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <a href="#features" className="transition-colors hover:text-foreground">Features</a>
            <button onClick={() => setPricingOpen(true)} className="transition-colors hover:text-foreground">Pricing</button>
            <a href="#refer" className="transition-colors hover:text-foreground">Refer &amp; earn</a>
            <Link to="/affiliates" className="transition-colors hover:text-foreground">Affiliates</Link>
            <Link to="/dashboard" className="transition-colors hover:text-foreground">Dashboard</Link>
          </div>
        </div>
      </footer>

      <PricingModal open={pricingOpen} onOpenChange={setPricingOpen} />

      <ScriptModal open={scriptOpen} onOpenChange={setScriptOpen} lead={scriptLead} />
      <ReviewsModal open={reviewsOpen} onOpenChange={setReviewsOpen} lead={reviewsLead} />
      <WhatsAppModal open={whatsappOpen} onOpenChange={setWhatsappOpen} lead={whatsappLead} />
    </div>
  );
};

export default Index;
