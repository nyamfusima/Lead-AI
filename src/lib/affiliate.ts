// Affiliate program client helpers (Supabase-native, balance mode).
//
// Terms (from intake):
//   Commission : 30% recurring lifetime + R50 flat bonus per conversion
//   Cookie     : 90-day first-touch (see ./attribution)
//
// Affiliates are external promoters, not AutoReach users — they access a
// private dashboard via a secret token rather than by logging in.

import { supabase } from "@/integrations/supabase/client";
import { captureAttribution, visitorId } from "@/lib/attribution";

export const AFFILIATE_RATE = 30; // % recurring, lifetime
export const AFFILIATE_BONUS = 50; // R50 flat bonus per conversion

export function affiliateLink(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/a/${code}`;
}

export function affiliateDashboardLink(token: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/affiliates/dashboard/${token}`;
}

/** Persist an affiliate touch (first touch wins; see ./attribution). */
export function captureAffiliateCode(code: string) {
  captureAttribution("affiliate", code);
}

/** Best-effort click log for /a/{code}. Never throws. */
export async function trackAffiliateClick(code: string): Promise<void> {
  try {
    await supabase.rpc("track_affiliate_click", {
      p_code: code,
      p_visitor_id: visitorId(),
      p_user_agent: navigator.userAgent,
      p_referrer_url: document.referrer || null,
    });
  } catch {
    /* analytics only — ignore failures */
  }
}

export interface AffiliateApplication {
  name: string;
  email: string;
  platform?: string;
  audienceSize?: string;
  promotionPlan?: string;
}

export interface AffiliateApplyResult {
  code: string;
  dashboard_token: string;
  existing: boolean;
}

export async function applyAffiliate(input: AffiliateApplication): Promise<AffiliateApplyResult> {
  const { data, error } = await supabase.rpc("apply_affiliate", {
    p_name: input.name,
    p_email: input.email,
    p_platform: input.platform || null,
    p_audience_size: input.audienceSize || null,
    p_promotion_plan: input.promotionPlan || null,
  });
  if (error) throw error;
  return data as unknown as AffiliateApplyResult;
}

export interface AffiliateDashboard {
  name: string | null;
  email: string;
  status: "pending" | "approved" | "rejected";
  code: string;
  commission_rate: number;
  flat_bonus: number;
  created_at: string;
  clicks: number;
  signups: number;
  conversions: number;
  commissions: number;
}

export async function getAffiliateDashboard(token: string): Promise<AffiliateDashboard | null> {
  const { data, error } = await supabase.rpc("affiliate_dashboard", { p_token: token });
  if (error) throw error;
  if (!data) return null;
  const d = data as Record<string, unknown>;
  return {
    name: (d.name as string) ?? null,
    email: d.email as string,
    status: d.status as AffiliateDashboard["status"],
    code: d.code as string,
    commission_rate: Number(d.commission_rate ?? 0),
    flat_bonus: Number(d.flat_bonus ?? 0),
    created_at: d.created_at as string,
    clicks: Number(d.clicks ?? 0),
    signups: Number(d.signups ?? 0),
    conversions: Number(d.conversions ?? 0),
    commissions: Number(d.commissions ?? 0),
  };
}

// ── admin ──────────────────────────────────────────────────────────────
export interface AdminAffiliate {
  id: string;
  name: string | null;
  email: string;
  platform: string | null;
  audience_size: string | null;
  promotion_plan: string | null;
  status: "pending" | "approved" | "rejected";
  code: string;
  commission_rate: number;
  flat_bonus: number;
  created_at: string;
  clicks: number;
  signups: number;
  conversions: number;
  commissions: number;
}

export async function adminListAffiliates(): Promise<AdminAffiliate[]> {
  const { data, error } = await supabase.rpc("admin_list_affiliates");
  if (error) throw error;
  return ((data ?? []) as unknown as AdminAffiliate[]).map((a) => ({
    ...a,
    commission_rate: Number(a.commission_rate),
    flat_bonus: Number(a.flat_bonus),
    clicks: Number(a.clicks),
    signups: Number(a.signups),
    conversions: Number(a.conversions),
    commissions: Number(a.commissions),
  }));
}

export async function adminSetAffiliateStatus(
  id: string,
  status: "approved" | "rejected" | "pending",
): Promise<void> {
  const { error } = await supabase.rpc("admin_set_affiliate_status", { p_id: id, p_status: status });
  if (error) throw error;
}
