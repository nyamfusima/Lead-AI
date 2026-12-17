import { useMemo, useState } from "react";
import { Copy, ExternalLink, FileText, Info, MessageCircle, Phone, Search, Send, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader, Panel, StageBadge, StatCard } from "@/components/dashboard/primitives";
import { timeAgo } from "@/lib/format";
import type { OutreachEvent, SavedLead } from "@/lib/workspace";

const ACTION_LABEL: Record<OutreachEvent["action"], { label: string; icon: React.ElementType }> = {
  drafted: { label: "Drafted", icon: FileText },
  copied: { label: "Copied", icon: Copy },
  opened: { label: "Opened in WhatsApp", icon: ExternalLink },
};

export function OutreachView({ saved, outreach, onWhatsApp, onScript, onFind }: {
  saved: SavedLead[];
  outreach: OutreachEvent[];
  onWhatsApp: (l: SavedLead) => void;
  onScript: (l: SavedLead) => void;
  onFind: () => void;
}) {
  const [q, setQ] = useState("");
  const touched = useMemo(() => new Set(outreach.map((e) => e.placeId || e.leadName)), [outreach]);
  const queue = saved
    .filter((l) => l.status !== "won" && l.status !== "lost")
    .filter((l) => !q.trim() || l.name.toLowerCase().includes(q.trim().toLowerCase()));
  const count = (a: OutreachEvent["action"]) => outreach.filter((e) => e.action === a).length;

  return (
    <div className="space-y-5">
      <PageHeader title="Outreach" description="Generate personalised WhatsApp openers and cold-call scripts from each business's reviews." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Messages drafted" value={count("drafted")} icon={FileText} tone="primary" hint="AI-generated drafts" />
        <StatCard label="Copied" value={count("copied")} icon={Copy} hint="copied to clipboard" delay={0.05} />
        <StatCard label="Opened in WhatsApp" value={count("opened")} icon={Send} hint="chat opened with draft" delay={0.1} />
        <StatCard label="Prospects reached" value={touched.size} icon={Users} hint="with any outreach action" delay={0.15} />
      </div>

      <p className="flex items-start gap-2 rounded-xl border bg-card px-4 py-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        AutoReach opens WhatsApp with your message ready to send. You send it yourself, so delivery and replies aren’t tracked here.
      </p>

      <div className="grid gap-5 xl:grid-cols-5">
        <Panel
          title="Outreach queue"
          description="Open prospects (not won or lost)"
          className="xl:col-span-3"
          bodyClassName="p-0"
          action={
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter" aria-label="Filter outreach queue" className="h-8 w-40 pl-8 text-xs" />
            </div>
          }
        >
          {saved.length === 0 ? (
            <EmptyState icon={MessageCircle} title="No prospects to contact" description="Save businesses from a search to start reaching out." action={<Button onClick={onFind}><Search className="h-4 w-4" />Find leads</Button>} />
          ) : queue.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No open prospects match.</p>
          ) : (
            <ul className="divide-y">
              {queue.slice(0, 50).map((l) => (
                <li key={l.id} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium">{l.name}</p>
                      {touched.has(l.placeId || l.name) && <span className="rounded bg-primary-soft px-1.5 py-0.5 text-[10px] font-semibold text-primary">Contacted</span>}
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <StageBadge stage={l.status} className="py-0" />
                      {l.phoneIntl || l.phone ? <span className="tabular">{l.phoneIntl || l.phone}</span> : <span>No phone</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline" onClick={() => onScript(l)}><Phone className="h-4 w-4" />Script</Button>
                    <Button size="sm" onClick={() => onWhatsApp(l)} className="bg-[#25D366] text-white hover:bg-[#1fb457]"><MessageCircle className="h-4 w-4" />WhatsApp</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Outreach history" description="Most recent first" className="xl:col-span-2" bodyClassName="p-0">
          {outreach.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Generated messages and actions will be logged here.</p>
          ) : (
            <ol className="max-h-[520px] divide-y overflow-y-auto scrollbar-thin">
              {outreach.slice(0, 100).map((e) => {
                const A = ACTION_LABEL[e.action];
                return (
                  <li key={e.id} className="flex gap-3 px-5 py-3">
                    <span className="grid h-8 w-8 shrink-0 place-content-center rounded-lg bg-primary-soft text-primary"><A.icon className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm"><span className="font-medium">{A.label}</span> · {e.leadName}</p>
                      {e.preview && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{e.preview}</p>}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(e.at)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
