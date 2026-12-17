import { useEffect, useState } from "react";
import { ExternalLink, Frown, Globe, Mail, MapPin, MessageCircle, Phone, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { OpportunityBadge, Rating } from "@/components/dashboard/primitives";
import { prettyUrl, timeAgo } from "@/lib/format";
import { StageSelect } from "@/components/dashboard/StageSelect";
import type { OutreachEvent, SavedLead, Stage } from "@/lib/workspace";

export function ProspectDrawer({
  lead, outreach, onClose, onStage, onNotes, onDelete, onWhatsApp, onScript, onReviews,
}: {
  lead: SavedLead | null;
  outreach: OutreachEvent[];
  onClose: () => void;
  onStage: (s: Stage) => void;
  onNotes: (n: string) => void;
  onDelete: () => void;
  onWhatsApp: () => void;
  onScript: () => void;
  onReviews: () => void;
}) {
  const [notes, setNotes] = useState(lead?.notes ?? "");
  useEffect(() => setNotes(lead?.notes ?? ""), [lead?.id, lead?.notes]);
  const history = lead ? outreach.filter((e) => (e.placeId && e.placeId === lead.placeId) || e.leadName === lead.name) : [];
  const dirty = notes !== (lead?.notes ?? "");

  return (
    <Sheet open={!!lead} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        {lead && (
          <>
            <SheetHeader className="space-y-2 border-b p-5 text-left">
              <div className="flex items-center gap-2">
                <StageSelect value={lead.status} onChange={onStage} />
                <OpportunityBadge hasWebsite={lead.hasWebsite} />
              </div>
              <SheetTitle className="text-lg leading-snug">{lead.name}</SheetTitle>
              <SheetDescription className="capitalize">
                {[lead.industry, lead.location].filter(Boolean).join(" · ") || "Saved prospect"} · saved {timeAgo(lead.savedAt)}
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-6 p-5">
              <section className="space-y-2.5 text-sm">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contact</h3>
                <Row icon={Phone}>{lead.phone ? <a href={`tel:${lead.phone}`} className="tabular hover:text-primary">{lead.phone}</a> : <Muted>No phone</Muted>}</Row>
                <Row icon={Mail}>{lead.email ? <a href={`mailto:${lead.email}`} className="break-all hover:text-primary">{lead.email}</a> : <Muted>No public email found</Muted>}</Row>
                <Row icon={Globe}>
                  {lead.website ? (
                    <a href={lead.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-primary hover:underline">
                      {prettyUrl(lead.website)} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : <Muted>No website</Muted>}
                </Row>
                {lead.address && <Row icon={MapPin}>{lead.address}</Row>}
                <div className="pt-1"><Rating rating={lead.rating} reviews={lead.reviewCount} /></div>
              </section>

              <section className="grid grid-cols-3 gap-2">
                <Button variant="outline" size="sm" onClick={onWhatsApp}><MessageCircle className="h-4 w-4" />WhatsApp</Button>
                <Button variant="outline" size="sm" onClick={onScript}><Phone className="h-4 w-4" />Script</Button>
                <Button variant="outline" size="sm" onClick={onReviews}><Frown className="h-4 w-4" />Reviews</Button>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Notes</h3>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Call outcomes, decision maker, next step…"
                  rows={4}
                  aria-label="Prospect notes"
                />
                <div className="flex justify-end">
                  <Button size="sm" disabled={!dirty} onClick={() => onNotes(notes)}>Save notes</Button>
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Outreach history</h3>
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No outreach recorded for this prospect yet.</p>
                ) : (
                  <ol className="relative space-y-3 border-l pl-4">
                    {history.slice(0, 10).map((e) => (
                      <li key={e.id} className="text-sm">
                        <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
                        <p className="font-medium">
                          {e.action === "drafted" ? "Message drafted" : e.action === "copied" ? "Message copied" : "Opened in WhatsApp"}
                          <span className="font-normal text-muted-foreground"> · {timeAgo(e.at)}</span>
                        </p>
                        {e.preview && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{e.preview}</p>}
                      </li>
                    ))}
                  </ol>
                )}
                <p className="text-[11px] text-muted-foreground">“Opened in WhatsApp” means the chat was opened with your message. AutoReach can’t confirm delivery.</p>
              </section>

              <div className="border-t pt-4">
                <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onDelete}>
                  <Trash2 className="h-4 w-4" />
                  Remove prospect
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Row({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
const Muted = ({ children }: { children: React.ReactNode }) => <span className="text-muted-foreground">{children}</span>;
