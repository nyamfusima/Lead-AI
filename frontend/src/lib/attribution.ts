// Unified first-touch attribution shared by the referral and affiliate
// programs. A single first-party cookie (`ar_src`) records the FIRST touch of
// either kind and is never overwritten — so if a visitor sees both a referral
// link and an affiliate link, the earlier one wins, and a user is attributed
// to at most one program.

import { supabase } from "@/integrations/supabase/client";

export type AttributionKind = "referral" | "affiliate";

export interface Attribution {
  kind: AttributionKind;
  code: string;
}

const SRC_COOKIE = "ar_src"; // "{kind}:{code}" — first touch, never overwritten
const VID_COOKIE = "ar_vid"; // stable anonymous visitor id
export const COOKIE_DAYS = 90; // attribution window (matches the affiliate spec)

/** Build a persistent (not session) cookie string. Pure — exported for tests. */
export function serializeCookie(name: string, value: string, days: number): string {
  const maxAge = Math.floor(days * 86400);
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  return `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Expires=${expires}; path=/; SameSite=Lax`;
}

function setCookie(name: string, value: string, days: number) {
  document.cookie = serializeCookie(name, value, days);
}

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/** Record a touch. First touch wins — an existing attribution is never replaced. */
export function captureAttribution(kind: AttributionKind, code: string) {
  const clean = code.trim().toUpperCase();
  if (!clean) return;
  if (!getCookie(SRC_COOKIE)) setCookie(SRC_COOKIE, `${kind}:${clean}`, COOKIE_DAYS);
}

export function getAttribution(): Attribution | null {
  const raw = getCookie(SRC_COOKIE);
  if (!raw) return null;
  const idx = raw.indexOf(":");
  if (idx < 0) return null;
  const kind = raw.slice(0, idx);
  const code = raw.slice(idx + 1);
  if ((kind === "referral" || kind === "affiliate") && code) return { kind, code };
  return null;
}

/** A stable per-browser id so repeat clicks from one visitor can be de-duped. */
export function visitorId(): string {
  let vid = getCookie(VID_COOKIE);
  if (!vid) {
    vid = crypto.randomUUID();
    setCookie(VID_COOKIE, vid, 365);
  }
  return vid;
}

/**
 * Attribute the signed-in user from their first-touch cookie. Routes to the
 * correct program; both server RPCs are idempotent and no-op if the user is
 * already attributed to either program. Best-effort — never throws.
 */
export async function attributeFromCookie(): Promise<void> {
  const attr = getAttribution();
  if (!attr) return;
  try {
    if (attr.kind === "referral") {
      await supabase.rpc("attribute_referral", { p_code: attr.code });
    } else {
      await supabase.rpc("attribute_affiliate", { p_code: attr.code });
    }
  } catch {
    /* attribution is best-effort */
  }
}
