// Referral program client helpers (Supabase-native, balance mode).
//
// Rewards (from intake):
//   Referrer : R10 account credit per converted referral
//   Referred : 20% off first payment + 14-day extended trial
//
// Cookie attribution (first touch across referral + affiliate) lives in
// ./attribution — this module owns only the referral-specific pieces.

import { supabase } from "@/integrations/supabase/client";
import { captureAttribution, visitorId } from "@/lib/attribution";

export const REFERRER_REWARD = 10; // R10 credit per conversion
export const REFERRED_DISCOUNT = 20; // 20% off first payment
export const REFERRED_TRIAL_DAYS = 14; // 14-day extended trial

const TOAST_KEY = "ar_referral_toast_at"; // success-moment cooldown timestamp
const TOAST_COOLDOWN_MS = 24 * 60 * 60 * 1000; // max one referral toast / 24h

/** Persist a referral touch (first touch wins; see ./attribution). */
export function captureReferralCode(code: string) {
  captureAttribution("referral", code);
}

// ── links & share ────────────────────────────────────────────────────────
export function referralLink(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/ref/${code}`;
}

const shareMessage = (url: string) =>
  `I've been using AutoReach to find local business leads on autopilot — it's great. ` +
  `Sign up with my link and get 20% off your first month + a 14-day extended trial: ${url}`;

export function shareLinks(code: string) {
  const url = referralLink(code);
  const msg = shareMessage(url);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(msg)}`,
    email: `mailto:?subject=${encodeURIComponent("Get 20% off AutoReach")}&body=${encodeURIComponent(msg)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}`,
  };
}

// ── rpc wrappers ─────────────────────────────────────────────────────────

/** Best-effort click log for /ref/{code}. Never throws. */
export async function trackReferralClick(code: string): Promise<void> {
  try {
    await supabase.rpc("track_referral_click", {
      p_code: code,
      p_visitor_id: visitorId(),
      p_user_agent: navigator.userAgent,
      p_referrer_url: document.referrer || null,
    });
  } catch {
    /* analytics only — ignore failures */
  }
}

export interface ReferralStats {
  code: string | null;
  total: number;
  pending: number;
  converted: number;
  clicks: number;
  credits: number;
}

export async function getReferralStats(): Promise<ReferralStats> {
  const { data, error } = await supabase.rpc("get_referral_stats");
  if (error) throw error;
  const s = (data ?? {}) as Partial<ReferralStats>;
  return {
    code: s.code ?? null,
    total: Number(s.total ?? 0),
    pending: Number(s.pending ?? 0),
    converted: Number(s.converted ?? 0),
    clicks: Number(s.clicks ?? 0),
    credits: Number(s.credits ?? 0),
  };
}

export interface ReferralRow {
  id: string;
  referred_email: string | null;
  status: string;
  credit_amount: number;
  signed_up_at: string;
  converted_at: string | null;
}

export async function getReferrals(): Promise<ReferralRow[]> {
  const { data, error } = await supabase
    .from("referrals")
    .select("id, referred_email, status, credit_amount, signed_up_at, converted_at")
    .order("signed_up_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, credit_amount: Number(r.credit_amount) }));
}

// ── success-moment toast cooldown (max once / 24h, across all triggers) ────
export function referralToastDue(): boolean {
  try {
    const last = Number(localStorage.getItem(TOAST_KEY) || 0);
    return Date.now() - last > TOAST_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function markReferralToastShown() {
  try {
    localStorage.setItem(TOAST_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

// ── misc ───────────────────────────────────────────────────────────────
/** Mask an email for display in a referrer/affiliate table (privacy). */
export function maskEmail(email: string | null): string {
  if (!email) return "Someone";
  const [user, domain] = email.split("@");
  if (!domain) return email;
  const shown = user.slice(0, Math.min(2, user.length));
  return `${shown}${"*".repeat(Math.max(1, user.length - shown.length))}@${domain}`;
}
