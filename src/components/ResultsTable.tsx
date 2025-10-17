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
import { Download } from "lucide-react";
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

const ResultsTable = ({ leads, onExportCSV }: ResultsTableProps) => {
  if (leads.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="container mx-auto max-w-6xl px-4 mt-12 mb-12"
    >
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Search Results ({leads.length} leads found)</h2>
        <Button onClick={onExportCSV} variant="outline" className="gap-2">
          <Download className="h-4 w-4" />
          Export to CSV
        </Button>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Business Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Website Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.map((lead, index) => (
              <motion.tr
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
                className="border-b"
              >
                <TableCell className="font-medium">{lead.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{lead.address}</TableCell>
                <TableCell className="text-sm">{lead.phone}</TableCell>
                <TableCell>
                  {lead.hasWebsite ? (
                    <span className="text-success font-medium">✓ Has website</span>
                  ) : (
                    <span className="text-destructive font-medium">✗ No website</span>
                  )}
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
