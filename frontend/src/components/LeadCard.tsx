import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Globe, Star, ExternalLink, Mail, Phone, Frown, MessageCircle, Save, Trash2,
} from "lucide-react";
import { motion } from "framer-motion";
import type { Lead } from "@/components/ResultsTable";

interface LeadCardProps {
  lead: Lead;
  index?: number;
  /** Small label under the name, e.g. the industry for a saved lead. */
  subtitle?: string;
  /** ISO date string — when shown, renders a "Saved <date>" line. */
  savedAt?: string;
  onViewReviews?: () => void;
  onWhatsApp?: () => void;
  onGenerateScript?: () => void;
  onSave?: () => void;
  onDelete?: () => void;
}

function StarRating({ rating, reviewCount }: { rating?: number | null; reviewCount?: number | null }) {
  if (!rating) return <span className="text-xs text-muted-foreground">No rating</span>;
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

/**
 * Mobile-first card representation of a single lead. Used on small screens in
 * place of the wide results/saved tables, which overflow horizontally on phones.
 */
const LeadCard = ({
  lead, index = 0, subtitle, savedAt,
  onViewReviews, onWhatsApp, onGenerateScript, onSave, onDelete,
}: LeadCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.04, 0.3) }}
    >
      <Card className="p-4">
        {/* Header: name + opportunity */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold leading-tight break-words">{lead.name}</p>
            {subtitle && (
              <p className="mt-0.5 text-xs capitalize text-muted-foreground">{subtitle}</p>
            )}
          </div>
          {lead.hasWebsite ? (
            <Badge variant="outline" className="shrink-0 gap-1 text-xs text-muted-foreground">
              <Globe className="h-3 w-3" />Has site
            </Badge>
          ) : (
            <Badge className="shrink-0 gap-1 border-amber-200 bg-amber-500/10 text-xs text-amber-600 hover:bg-amber-500/20">
              <Globe className="h-3 w-3" />High opp
            </Badge>
          )}
        </div>

        {lead.address && (
          <p className="mt-1 text-xs text-muted-foreground break-words">{lead.address}</p>
        )}

        {/* Details */}
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <Star className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <StarRating rating={lead.rating} reviewCount={lead.reviewCount} />
          </div>

          <div className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            {lead.phone ? (
              <a href={`tel:${lead.phone}`} className="hover:text-primary">{lead.phone}</a>
            ) : (
              <span className="text-muted-foreground">No phone</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            {lead.email ? (
              <a href={`mailto:${lead.email}`} className="min-w-0 truncate hover:text-primary">
                {lead.email}
              </a>
            ) : (
              <span className="text-muted-foreground">No email</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Globe className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            {lead.website ? (
              <a
                href={lead.website}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-w-0 items-center gap-1 truncate text-primary hover:underline"
              >
                <ExternalLink className="h-3 w-3 shrink-0" />
                <span className="truncate">{lead.website.replace(/^https?:\/\/(www\.)?/, "")}</span>
              </a>
            ) : (
              <span className="text-muted-foreground">No website</span>
            )}
          </div>
        </div>

        {savedAt && (
          <p className="mt-3 text-xs text-muted-foreground">
            Saved {new Date(savedAt).toLocaleDateString()}
          </p>
        )}

        {/* Actions */}
        {(onViewReviews || onWhatsApp || onGenerateScript || onSave || onDelete) && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
            {onViewReviews && (
              <Button
                size="sm" variant="outline"
                className="flex-1 gap-1.5 border-amber-300 text-amber-600 hover:bg-amber-50"
                onClick={onViewReviews}
              >
                <Frown className="h-4 w-4" />Reviews
              </Button>
            )}
            {onWhatsApp && (
              <Button
                size="sm" variant="outline"
                className="flex-1 gap-1.5 border-[#25D366]/50 text-[#128C7E] hover:bg-[#25D366]/10"
                onClick={onWhatsApp}
              >
                <MessageCircle className="h-4 w-4" />WhatsApp
              </Button>
            )}
            {onGenerateScript && (
              <Button
                size="sm" variant="outline"
                className="flex-1 gap-1.5 border-brand/40 text-brand hover:bg-brand/5"
                onClick={onGenerateScript}
              >
                <Phone className="h-4 w-4" />Script
              </Button>
            )}
            {onSave && (
              <Button size="sm" variant="default" className="flex-1 gap-1.5" onClick={onSave}>
                <Save className="h-4 w-4" />Save
              </Button>
            )}
            {onDelete && (
              <Button
                size="sm" variant="ghost"
                className="ml-auto gap-1.5 text-muted-foreground hover:text-destructive"
                onClick={onDelete}
              >
                <Trash2 className="h-4 w-4" />Remove
              </Button>
            )}
          </div>
        )}
      </Card>
    </motion.div>
  );
};

export default LeadCard;
