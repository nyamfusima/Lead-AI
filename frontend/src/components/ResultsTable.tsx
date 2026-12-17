import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, Globe, PhoneCall, Star, ExternalLink, Mail, Phone, Frown, MessageCircle } from "lucide-react";
import { motion } from "framer-motion";
import LeadCard from "@/components/LeadCard";

export interface Lead {
  name: string;
  address: string;
  phone: string;
  phoneIntl?: string | null;
  hasWebsite: boolean;
  website?: string | null;
  email?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  placeId?: string | null;
}

interface ResultsTableProps {
  leads: Lead[];
  onExportCSV: () => void;
  onGenerateScript?: (lead: Lead) => void;
  onViewReviews?: (lead: Lead) => void;
  onWhatsApp?: (lead: Lead) => void;
}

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

function OpportunityBadge({ hasWebsite }: { hasWebsite: boolean }) {
  if (!hasWebsite) {
    return (
      <Badge className="gap-1 bg-amber-500/10 text-amber-600 border-amber-200 hover:bg-amber-500/20 font-medium">
        <Globe className="h-3 w-3" />
        High opportunity
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground font-normal">
      <Globe className="h-3 w-3" />
      Has website
    </Badge>
  );
}

const ResultsTable = ({ leads, onExportCSV, onGenerateScript, onViewReviews, onWhatsApp }: ResultsTableProps) => {
  const hasActions = Boolean(onGenerateScript || onViewReviews || onWhatsApp);
  if (leads.length === 0) return null;

  const highOpportunity = leads.filter((l) => !l.hasWebsite).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="container mx-auto max-w-6xl px-4 mt-12 mb-12"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">{leads.length} leads found</h2>
          {highOpportunity > 0 && (
            <p className="text-sm text-muted-foreground mt-0.5">
              <span className="font-medium text-amber-600">{highOpportunity}</span> high-opportunity businesses identified
            </p>
          )}
        </div>
        <Button onClick={onExportCSV} variant="outline" size="sm" className="gap-2 self-start sm:self-auto">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Mobile: stacked cards */}
      <div className="space-y-3 md:hidden">
        {leads.map((lead, index) => (
          <LeadCard
            key={index}
            lead={lead}
            index={index}
            onViewReviews={onViewReviews ? () => onViewReviews(lead) : undefined}
            onWhatsApp={onWhatsApp ? () => onWhatsApp(lead) : undefined}
            onGenerateScript={onGenerateScript ? () => onGenerateScript(lead) : undefined}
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
              {hasActions && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.map((lead, index) => (
              <motion.tr
                key={index}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: index * 0.05 }}
                className="border-b hover:bg-muted/30 transition-colors"
              >
                <TableCell className="font-medium py-3.5">
                  <div>
                    <p>{lead.name}</p>
                    {lead.address && (
                      <p className="text-xs text-muted-foreground truncate max-w-[180px]">{lead.address}</p>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-sm py-3.5">
                  {lead.phone ? (
                    <a href={`tel:${lead.phone}`} className="hover:text-primary transition-colors">
                      {lead.phone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">N/A</span>
                  )}
                </TableCell>
                <TableCell className="text-sm py-3.5">
                  {lead.email ? (
                    <a href={`mailto:${lead.email}`} className="hover:text-primary transition-colors flex items-center gap-1">
                      <Mail className="h-3 w-3 shrink-0" />
                      {lead.email}
                    </a>
                  ) : (
                    <span className="text-muted-foreground text-xs">Not available</span>
                  )}
                </TableCell>
                <TableCell className="text-sm py-3.5">
                  {lead.website ? (
                    <a
                      href={lead.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-primary hover:underline max-w-[160px] truncate"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      {lead.website.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  ) : (
                    <span className="text-muted-foreground text-xs">No website</span>
                  )}
                </TableCell>
                <TableCell className="py-3.5">
                  <StarRating rating={lead.rating} reviewCount={lead.reviewCount} />
                </TableCell>
                <TableCell className="py-3.5">
                  <OpportunityBadge hasWebsite={lead.hasWebsite} />
                </TableCell>
                {hasActions && (
                  <TableCell className="py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {onViewReviews && (
                        <Button
                          size="icon" variant="outline" title="View negative reviews"
                          className="h-8 w-8 border-amber-300 text-amber-600 hover:bg-amber-50"
                          onClick={() => onViewReviews(lead)}
                        >
                          <Frown className="h-4 w-4" />
                        </Button>
                      )}
                      {onWhatsApp && (
                        <Button
                          size="icon" variant="outline" title="WhatsApp message"
                          className="h-8 w-8 border-[#25D366]/50 text-[#128C7E] hover:bg-[#25D366]/10"
                          onClick={() => onWhatsApp(lead)}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                      )}
                      {onGenerateScript && (
                        <Button
                          size="icon" variant="outline" title="Cold-call script"
                          className="h-8 w-8 border-brand/40 text-brand hover:bg-brand/5"
                          onClick={() => onGenerateScript(lead)}
                        >
                          <Phone className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                )}
              </motion.tr>
            ))}
          </TableBody>
        </Table>
      </Card>
    </motion.div>
  );
};

export default ResultsTable;
