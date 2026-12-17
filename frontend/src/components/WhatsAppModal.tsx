import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { API_URL } from "@/lib/api";
import type { ScriptLead } from "@/components/ScriptModal";
import { MessageCircle, Sparkles, Copy, Loader2, AlertTriangle, ExternalLink } from "lucide-react";

interface WhatsAppModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: ScriptLead | null;
  onGenerated?: () => void;
  /** Reports user actions for the local outreach log. "opened" means the
   * WhatsApp link was opened. It does NOT confirm the message was sent. */
  onAction?: (action: "drafted" | "copied" | "opened", message: string) => void;
}

// wa.me needs an international number, digits only (no +, spaces or dashes).
function waNumber(lead: ScriptLead | null): string | null {
  const raw = lead?.phoneIntl || lead?.phone;
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  // Only trust it as international if we had the intl number (has country code).
  return lead?.phoneIntl && digits.length >= 8 ? digits : null;
}

const WhatsAppModal = ({ open, onOpenChange, lead, onGenerated, onAction }: WhatsAppModalProps) => {
  const { toast } = useToast();
  const [serviceOffered, setServiceOffered] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMessage(null);
    setError(null);
  }, [lead, open]);

  const handleGenerate = async () => {
    if (!lead) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/whatsapp`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer mock-user" },
        body: JSON.stringify({
          business_name: lead.name,
          place_id: lead.placeId ?? null,
          industry: lead.industry,
          location: lead.location,
          service_offered: serviceOffered.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw new Error(detail?.detail || `Request failed (${res.status})`);
      }
      const json = await res.json();
      setMessage(json.message);
      onGenerated?.();
      onAction?.("drafted", json.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the message. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const number = waNumber(lead);
  const waLink = number && message ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#25D366]/15 text-[#128C7E]">
              <MessageCircle className="h-4 w-4" />
            </span>
            WhatsApp message
          </DialogTitle>
          <DialogDescription>
            {lead?.name
              ? `A short, personalised opener for ${lead.name}, ready to send on WhatsApp.`
              : "Generate a personalised WhatsApp opener."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="wa-service" className="text-sm font-medium">
            What do you offer? <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="wa-service"
              placeholder="e.g. website design, an AI receptionist"
              value={serviceOffered}
              onChange={(e) => setServiceOffered(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !loading && handleGenerate()}
              className="h-11"
            />
            <Button variant="gradient" className="h-11 shrink-0" onClick={handleGenerate} disabled={loading || !lead}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {loading ? "Generating…" : message ? "Regenerate" : "Generate"}
            </Button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="space-y-3">
            {/* Editable draft, styled as a WhatsApp bubble */}
            <div className="space-y-1.5">
              <Label htmlFor="wa-message" className="text-xs font-medium text-muted-foreground">
                AI draft. Edit anything before you send it.
              </Label>
              <Textarea
                id="wa-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={Math.min(10, Math.max(4, message.split("\n").length + 2))}
                className="rounded-2xl rounded-tl-sm border-[#25D366]/30 bg-[#25D366]/5 text-sm leading-relaxed focus-visible:ring-[#25D366]/40"
              />
              <p className="text-right text-[11px] text-muted-foreground tabular">{message.length} characters</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                className="gap-2 bg-[#25D366] text-white hover:bg-[#20bd5a] disabled:opacity-50"
                disabled={!waLink}
                asChild={!!waLink}
              >
                {waLink ? (
                  <a href={waLink} target="_blank" rel="noopener noreferrer" onClick={() => onAction?.("opened", message)}>
                    <MessageCircle className="h-4 w-4" />
                    Open in WhatsApp
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span>
                    <MessageCircle className="h-4 w-4" />
                    Open in WhatsApp
                  </span>
                )}
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() =>
                  navigator.clipboard.writeText(message).then(() => {
                    toast({ description: "Message copied" });
                    onAction?.("copied", message);
                  })
                }
              >
                <Copy className="h-4 w-4" />
                Copy
              </Button>
            </div>

            {!number && (
              <p className="text-xs text-muted-foreground">
                No international phone number on file for this lead, so the direct WhatsApp link is disabled. Copy the
                message and paste it into WhatsApp manually. Run the search again to refresh phone data.
              </p>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default WhatsAppModal;
