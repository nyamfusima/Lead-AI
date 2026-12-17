import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { API_URL } from "@/lib/api";
import type { ScriptLead } from "@/components/ScriptModal";
import { Star, Loader2, AlertTriangle, Sparkles, MessageSquareQuote, Frown } from "lucide-react";

interface ReviewItem {
  author?: string | null;
  rating?: number | null;
  text: string;
  relative_time?: string | null;
}

interface ReviewsData {
  business_name?: string | null;
  rating?: number | null;
  review_count?: number | null;
  reviews: ReviewItem[];
  negative_reviews: ReviewItem[];
}

interface ReviewsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: ScriptLead | null;
}

function Stars({ rating }: { rating?: number | null }) {
  const r = rating ?? 0;
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-3.5 w-3.5 ${n <= r ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"}`}
        />
      ))}
    </span>
  );
}

function ReviewCard({ review }: { review: ReviewItem }) {
  return (
    <li className="rounded-xl border border-border bg-card p-3.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Stars rating={review.rating} />
          {review.author && <span className="text-xs font-medium text-foreground">{review.author}</span>}
        </div>
        {review.relative_time && (
          <span className="shrink-0 text-xs text-muted-foreground">{review.relative_time}</span>
        )}
      </div>
      <p className="text-sm leading-relaxed text-foreground">{review.text}</p>
    </li>
  );
}

const ReviewsModal = ({ open, onOpenChange, lead }: ReviewsModalProps) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReviewsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [themes, setThemes] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !lead) return;

    // Reset per-open state.
    setData(null);
    setError(null);
    setShowAll(false);
    setSummary(null);
    setThemes([]);

    if (!lead.placeId) {
      setError("This lead has no Google place reference, so its reviews can't be fetched. Re-run the search to refresh.");
      return;
    }

    const controller = new AbortController();
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/reviews?place_id=${encodeURIComponent(lead.placeId!)}`, {
          headers: { Authorization: "Bearer mock-user" },
          signal: controller.signal,
        });
        if (!res.ok) {
          const detail = await res.json().catch(() => null);
          throw new Error(detail?.detail || `Request failed (${res.status})`);
        }
        setData(await res.json());
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError(err instanceof Error ? err.message : "Could not load reviews.");
        }
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [open, lead]);

  const handleSummarize = async () => {
    if (!lead || !data) return;
    setSummarizing(true);
    try {
      const res = await fetch(`${API_URL}/reviews/summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer mock-user" },
        body: JSON.stringify({ business_name: lead.name, reviews: data.negative_reviews }),
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw new Error(detail?.detail || `Request failed (${res.status})`);
      }
      const json = await res.json();
      setSummary(json.summary);
      setThemes(json.themes || []);
    } catch (err) {
      setSummary(err instanceof Error ? err.message : "Could not summarise the reviews.");
    } finally {
      setSummarizing(false);
    }
  };

  const negatives = data?.negative_reviews ?? [];
  const shown = showAll ? data?.reviews ?? [] : negatives;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Frown className="h-4 w-4" />
            </span>
            Negative reviews
          </DialogTitle>
          <DialogDescription>
            {lead?.name ? (
              <span className="flex flex-wrap items-center gap-2">
                <span>{lead.name}</span>
                {data?.rating != null && (
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {data.rating.toFixed(1)}
                    {data.review_count != null && (
                      <span className="text-muted-foreground">({data.review_count.toLocaleString()})</span>
                    )}
                  </span>
                )}
              </span>
            ) : (
              "View a business's negative Google reviews."
            )}
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading reviews…
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data && !loading && (
          <div className="space-y-4">
            {/* AI summary */}
            {negatives.length > 0 && (
              <section className="rounded-xl border border-brand/20 bg-brand/5 p-4">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <MessageSquareQuote className="h-4 w-4 text-brand" />
                    Complaint summary
                  </h3>
                  {!summary && (
                    <Button variant="gradient" size="sm" className="h-8 gap-1.5 text-xs" onClick={handleSummarize} disabled={summarizing}>
                      {summarizing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {summarizing ? "Summarising…" : "Summarise"}
                    </Button>
                  )}
                </div>
                {summary ? (
                  <>
                    <p className="text-sm leading-relaxed text-foreground">{summary}</p>
                    {themes.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {themes.map((t, i) => (
                          <Badge key={i} variant="outline" className="border-brand/30 bg-background text-foreground">
                            {t}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Let AI pull out the recurring complaints across these reviews.
                  </p>
                )}
              </section>
            )}

            {/* Review list */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  {showAll
                    ? `All reviews (${data.reviews.length})`
                    : `Negative reviews (${negatives.length})`}
                </h3>
                {data.reviews.length > negatives.length && (
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setShowAll((s) => !s)}>
                    {showAll ? "Show negative only" : "Show all reviews"}
                  </Button>
                )}
              </div>

              {shown.length === 0 ? (
                <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  No negative reviews surfaced. Google's API returns only up to ~5 of the "most relevant" reviews per
                  business, so a clean result here doesn't mean the business has no complaints.
                  {data.reviews.length > 0 && " Use “Show all reviews” to see what was returned."}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {shown.map((r, i) => (
                    <ReviewCard key={i} review={r} />
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ReviewsModal;
