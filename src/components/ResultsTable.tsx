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
import { Download, Globe, GlobeOff, PhoneCall } from "lucide-react";
import { motion } from "framer-motion";

export interface Lead {
  name: string;
  address: string;
  phone: string;
  hasWebsite: boolean;
}

interface ResultsTableProps {
  leads: Lead[];
  onExportCSV: () => void;
}

function OpportunityBadge({ hasWebsite }: { hasWebsite: boolean }) {
  if (!hasWebsite) {
    return (
      <Badge className="gap-1 bg-amber-500/10 text-amber-600 border-amber-200 hover:bg-amber-500/20 font-medium">
        <GlobeOff className="h-3 w-3" />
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

const ResultsTable = ({ leads, onExportCSV }: ResultsTableProps) => {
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

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="font-semibold">Business</TableHead>
              <TableHead className="font-semibold">Address</TableHead>
              <TableHead className="font-semibold">
                <span className="flex items-center gap-1.5">
                  <PhoneCall className="h-3.5 w-3.5" />
                  Phone
                </span>
              </TableHead>
              <TableHead className="font-semibold">Opportunity</TableHead>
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
                <TableCell className="font-medium py-3.5">{lead.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground py-3.5 max-w-[220px] truncate">
                  {lead.address || "—"}
                </TableCell>
                <TableCell className="text-sm py-3.5">
                  {lead.phone ? (
                    <a
                      href={`tel:${lead.phone}`}
                      className="hover:text-primary transition-colors"
                    >
                      {lead.phone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="py-3.5">
                  <OpportunityBadge hasWebsite={lead.hasWebsite} />
                </TableCell>
              </motion.tr>
            ))}
          </TableBody>
        </Table>
      </Card>
    </motion.div>
  );
};

export default ResultsTable;
