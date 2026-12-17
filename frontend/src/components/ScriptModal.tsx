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
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { API_URL } from "@/lib/api";
import {
  Phone, Sparkles, Copy, Loader2, AlertTriangle, MessageSquareQuote, ShieldQuestion,
} from "lucide-react";

export interface ScriptLead {
  name: string;
  placeId?: string | null;
  phone?: string | null;
  phoneIntl?: string | null;
  industry?: string;
  location?: string;
}

interface ScriptResult {
  business_name: string;
  pain_points: string[];
  opening_line: string;
  script: string;
  objection_responses: string[];
  negative_reviews_used: { rating?: number | null; text: string; relative_time?: string | null }[];
  model: string;
}

interface ScriptModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: ScriptLead | null;
  onGenerated?: () => void;
}

const ScriptModal = ({ open, onOpenChange, lead, onGenerated }: ScriptModalProps) => {
  const { toast } = useToast();
  const [serviceOffered, setServiceOffered] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScriptResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset when the targeted lead changes (or the modal closes).
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [lead, open]);

  const handleGenerate = async () => {
    if (!lead) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(`${API_URL}/script`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer mock-user",
        },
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

      setResult(await res.json());
      onGenerated?.();
    } catch (err) {
      console.error("Script generation failed:", err);
      setError(err instanceof Error ? err.message : "Could not generate the script. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast({ description: `${label} copied` }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-brand-foreground to-brand text-white">
              <Phone className="h-4 w-4" />
            </span>
            Cold-call script
          </DialogTitle>
          <DialogDescription>
            {lead?.name
              ? `A personalised opener for ${lead.name}, built from its negative Google reviews.`
              : "Generate a personalised cold-call script from a business's negative reviews."}
          </DialogDescription>
        </DialogHeader>

        {/* Service input + generate */}
        <div className="space-y-2">
          <Label htmlFor="service-offered" className="text-sm font-medium">
            What do you offer? <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="service-offered"
              placeholder="e.g. website design, an AI receptionist, Google Ads"
              value={serviceOffered}
              onChange={(e) => setServiceOffered(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !loading && handleGenerate()}
              className="h-11"
            />
            <Button
              variant="gradient"
              className="h-11 shrink-0"
              onClick={handleGenerate}
              disabled={loading || !lead}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {result ? "Regenerate" : "Generate script"}
                </>
              )}
            </Button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="space-y-5">
            {/* Pain points */}
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <MessageSquareQuote className="h-4 w-4 text-brand" />
                Pain points {result.negative_reviews_used.length > 0 && (
                  <span className="font-normal text-muted-foreground">
                    · from {result.negative_reviews_used.length} negative review
                    {result.negative_reviews_used.length === 1 ? "" : "s"}
                  </span>
                )}
              </h3>
              {result.pain_points.length === 0 ? (
                <p className="text-sm text-muted-foreground">No specific pain points identified.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {result.pain_points.map((p, i) => (
                    <Badge key={i} variant="outline" className="border-brand/30 bg-brand/5 text-foreground">
                      {p}
                    </Badge>
                  ))}
                </div>
              )}
            </section>

            {/* Opening line */}
            <section className="rounded-xl border border-brand/20 bg-brand/5 p-4">
              <div className="mb-1 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Opening line</h3>
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => copy(result.opening_line, "Opening line")}>
                  <Copy className="h-3 w-3" /> Copy
                </Button>
              </div>
              <p className="text-sm leading-relaxed text-foreground">{result.opening_line}</p>
            </section>

            {/* Full script */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">Full script</h3>
                <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => copy(result.script, "Script")}>
                  <Copy className="h-3 w-3" /> Copy
                </Button>
              </div>
              <p className="whitespace-pre-wrap rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed text-foreground">
                {result.script}
              </p>
            </section>

            {/* Objections */}
            {result.objection_responses.length > 0 && (
              <section>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                  <ShieldQuestion className="h-4 w-4 text-brand" />
                  Likely objections
                </h3>
                <ul className="space-y-2">
                  {result.objection_responses.map((o, i) => (
                    <li key={i} className="rounded-lg border border-border bg-card p-3 text-sm leading-relaxed">
                      {o}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-center text-xs text-muted-foreground">Generated by {result.model}</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ScriptModal;
