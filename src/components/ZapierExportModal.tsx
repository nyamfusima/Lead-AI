import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileSpreadsheet } from "lucide-react";

interface Lead {
  name: string;
  address: string;
  phone: string;
  hasWebsite: boolean;
}

interface ZapierExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leads: Lead[];
}

const ZapierExportModal = ({ open, onOpenChange, leads }: ZapierExportModalProps) => {
  const [webhookUrl, setWebhookUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!webhookUrl.trim()) {
      toast({
        title: "Error",
        description: "Please enter your Zapier webhook URL",
        variant: "destructive",
      });
      return;
    }

    if (leads.length === 0) {
      toast({
        title: "No Data",
        description: "No leads to export. Run a search first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        mode: "no-cors",
        body: JSON.stringify({
          timestamp: new Date().toISOString(),
          source: "Webwise LeadFinder",
          total_leads: leads.length,
          leads: leads.map(lead => ({
            business_name: lead.name,
            phone: lead.phone,
            address: lead.address,
            has_website: lead.hasWebsite ? "Yes" : "No",
          })),
        }),
      });

      toast({
        title: "Export Sent",
        description: "Data sent to Zapier. Check your Google Sheet to confirm.",
      });
      
      onOpenChange(false);
    } catch (error) {
      console.error("Error triggering webhook:", error);
      toast({
        title: "Export Failed",
        description: "Failed to send data. Please check the webhook URL.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-green-600" />
            Export to Google Sheets
          </DialogTitle>
          <DialogDescription>
            Send your leads directly to a Google Sheet via Zapier webhook.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleExport} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="webhook-url">Zapier Webhook URL</Label>
            <Input
              id="webhook-url"
              type="url"
              placeholder="https://hooks.zapier.com/hooks/catch/..."
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Create a Zap with "Webhooks by Zapier" trigger → "Google Sheets" action
            </p>
          </div>

          <div className="bg-muted/50 rounded-lg p-3 text-sm">
            <p className="font-medium mb-1">Ready to export:</p>
            <p className="text-muted-foreground">{leads.length} leads</p>
          </div>

          <div className="flex gap-3 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} className="gap-2">
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" />
                  Export
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ZapierExportModal;
