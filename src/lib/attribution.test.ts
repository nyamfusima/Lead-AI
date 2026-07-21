import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the Supabase client so nothing hits the network and we can assert RPCs.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn(() => Promise.resolve({ data: null, error: null })), from: vi.fn() },
}));

import { supabase } from "@/integrations/supabase/client";
import {
  captureAttribution,
  getAttribution,
  visitorId,
  attributeFromCookie,
  serializeCookie,
  COOKIE_DAYS,
} from "@/lib/attribution";

const rpc = supabase.rpc as unknown as ReturnType<typeof vi.fn>;

describe("attribution cookie", () => {
  it("captures a referral touch and reads it back (uppercased)", () => {
    captureAttribution("referral", "abc123");
    expect(getAttribution()).toEqual({ kind: "referral", code: "ABC123" });
  });

  it("first touch wins — a later capture never overwrites (referral first)", () => {
    captureAttribution("referral", "REF1");
    captureAttribution("affiliate", "AFF1");
    expect(getAttribution()).toEqual({ kind: "referral", code: "REF1" });
  });

  it("first touch wins across programs regardless of order (affiliate first)", () => {
    captureAttribution("affiliate", "AFF9");
    captureAttribution("referral", "REF9");
    expect(getAttribution()).toEqual({ kind: "affiliate", code: "AFF9" });
  });

  it("ignores blank codes", () => {
    captureAttribution("referral", "   ");
    expect(getAttribution()).toBeNull();
  });

  it("returns null with no cookie", () => {
    expect(getAttribution()).toBeNull();
  });
});

describe("serializeCookie — 90-day persistence", () => {
  it("writes a 90-day Max-Age (not a session cookie)", () => {
    expect(COOKIE_DAYS).toBe(90);
    const c = serializeCookie("ar_src", "referral:ABC123", COOKIE_DAYS);
    expect(c).toContain("Max-Age=7776000"); // 90 * 86400
    expect(c).toContain("ar_src=referral%3AABC123");
    expect(c).toContain("path=/");
    expect(c).toMatch(/Expires=/);
  });
});

describe("visitorId", () => {
  it("is stable across calls (persisted in a cookie)", () => {
    const a = visitorId();
    const b = visitorId();
    expect(a).toBe(b);
    expect(a).toMatch(/[0-9a-f-]{20,}/i);
  });
});

describe("attributeFromCookie routing", () => {
  beforeEach(() => rpc.mockClear());

  it("no cookie → calls no RPC", async () => {
    await attributeFromCookie();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("referral cookie → attribute_referral", async () => {
    captureAttribution("referral", "REFXY");
    await attributeFromCookie();
    expect(rpc).toHaveBeenCalledWith("attribute_referral", { p_code: "REFXY" });
  });

  it("affiliate cookie → attribute_affiliate", async () => {
    captureAttribution("affiliate", "AFFXY");
    await attributeFromCookie();
    expect(rpc).toHaveBeenCalledWith("attribute_affiliate", { p_code: "AFFXY" });
  });
});
