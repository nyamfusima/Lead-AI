// Local CRM workspace: saved prospects, pipeline stage, notes, search history
// and an outreach activity log. Everything is real user activity persisted in
// this browser's localStorage (same storage the app already used for saved
// leads). Nothing here is sample or demo data.
import { useCallback, useEffect, useState } from "react";
import type { Lead } from "@/components/ResultsTable";

export const SAVED_KEY = "autoreach_saved_leads"; // existing key, kept for compatibility
export const HISTORY_KEY = "autoreach_search_history";
export const OUTREACH_KEY = "autoreach_outreach_log";

export type Stage = "new" | "contacted" | "proposal" | "won" | "lost";

export const STAGES: { id: Stage; label: string; tone: string; dot: string }[] = [
  { id: "new", label: "New", tone: "bg-primary/10 text-primary border-primary/20", dot: "bg-primary" },
  { id: "contacted", label: "Contacted", tone: "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-300", dot: "bg-sky-500" },
  { id: "proposal", label: "Proposal", tone: "bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:text-indigo-300", dot: "bg-indigo-500" },
  { id: "won", label: "Won", tone: "bg-success/10 text-success border-success/20", dot: "bg-success" },
  { id: "lost", label: "Lost", tone: "bg-muted text-muted-foreground border-border", dot: "bg-muted-foreground/60" },
];
export const stageMeta = (s: Stage | undefined) => STAGES.find((x) => x.id === (s ?? "new")) ?? STAGES[0];

export interface SavedLead extends Lead {
  id: string;
  savedAt: string;
  industry?: string;
  location?: string;
  /** Pipeline stage. Missing on leads saved by older versions → treated as "new". */
  status?: Stage;
  notes?: string;
  updatedAt?: string;
}

export interface SearchRecord {
  id: string;
  industry: string;
  location: string;
  at: string;
  status: "ok" | "partial" | "failed";
  count: number;
  noWebsite: number;
  error?: string;
}

export interface OutreachEvent {
  id: string;
  at: string;
  leadName: string;
  placeId?: string | null;
  channel: "whatsapp" | "script";
  action: "drafted" | "copied" | "opened";
  preview?: string;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / disabled: keep in-memory state */
  }
}

const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const sameLead = (a: Pick<Lead, "name" | "phone" | "placeId">, b: Pick<Lead, "name" | "phone" | "placeId">) =>
  (a.placeId && b.placeId ? a.placeId === b.placeId : a.name === b.name && a.phone === b.phone);

/** Persisted list state that stays in sync with localStorage. */
function usePersisted<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => read(key, fallback));
  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        write(key, resolved);
        return resolved;
      });
    },
    [key],
  );
  // Keep multiple tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) setValue(read(key, fallback));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [value, update] as const;
}

export function useWorkspace() {
  const [saved, setSaved] = usePersisted<SavedLead[]>(SAVED_KEY, []);
  const [history, setHistory] = usePersisted<SearchRecord[]>(HISTORY_KEY, []);
  const [outreach, setOutreach] = usePersisted<OutreachEvent[]>(OUTREACH_KEY, []);

  /** Save leads; returns how many were new (duplicates are skipped). */
  const saveLeads = useCallback(
    (leads: Lead[], query?: { industry: string; location: string } | null) => {
      let added = 0;
      setSaved((prev) => {
        const fresh: SavedLead[] = [];
        for (const lead of leads) {
          if (prev.some((s) => sameLead(s, lead)) || fresh.some((s) => sameLead(s, lead))) continue;
          fresh.push({
            ...lead,
            id: uid(),
            savedAt: new Date().toISOString(),
            industry: query?.industry,
            location: query?.location,
            status: "new",
          });
        }
        added = fresh.length;
        return [...fresh, ...prev];
      });
      return added;
    },
    [setSaved],
  );

  const removeLeads = useCallback((ids: string[]) => setSaved((prev) => prev.filter((l) => !ids.includes(l.id))), [setSaved]);

  const updateLeads = useCallback(
    (ids: string[], patch: Partial<Pick<SavedLead, "status" | "notes">>) =>
      setSaved((prev) => prev.map((l) => (ids.includes(l.id) ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l))),
    [setSaved],
  );

  const recordSearch = useCallback(
    (entry: Omit<SearchRecord, "id" | "at">) =>
      setHistory((prev) => [{ ...entry, id: uid(), at: new Date().toISOString() }, ...prev].slice(0, 200)),
    [setHistory],
  );

  const recordOutreach = useCallback(
    (entry: Omit<OutreachEvent, "id" | "at">) =>
      setOutreach((prev) => [{ ...entry, id: uid(), at: new Date().toISOString() }, ...prev].slice(0, 500)),
    [setOutreach],
  );

  const clearHistory = useCallback(() => setHistory([]), [setHistory]);

  return { saved, history, outreach, saveLeads, removeLeads, updateLeads, recordSearch, recordOutreach, clearHistory };
}

export type Workspace = ReturnType<typeof useWorkspace>;

/** CSV export with proper quoting (handles commas, quotes and newlines). */
export function downloadCSV(rows: (string | number | null | undefined)[][], filename: string) {
  const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const leadCsvHeader = ["Business Name", "Phone", "Email", "Website", "Address", "Rating", "Reviews", "Has Website"];
export const leadCsvRow = (l: Lead) => [l.name, l.phone, l.email, l.website, l.address, l.rating, l.reviewCount, l.hasWebsite ? "Yes" : "No"];

/** Bucket ISO timestamps into the last `days` calendar days (oldest first). */
export function dailyBuckets<T>(items: T[], getDate: (t: T) => string, days: number, weight: (t: T) => number = () => 1) {
  const out: { key: string; label: string; value: number }[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString(undefined, days > 14 ? { day: "numeric", month: "short" } : { weekday: "short" }),
      value: 0,
    });
  }
  const start = new Date(today);
  start.setDate(today.getDate() - (days - 1));
  for (const item of items) {
    const d = new Date(getDate(item));
    if (Number.isNaN(d.getTime()) || d < start) continue;
    const idx = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - start.getTime()) / 86400000);
    if (idx >= 0 && idx < out.length) out[idx].value += weight(item);
  }
  return out;
}
