import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

import { supabase } from "@/integrations/supabase/client";
import {
  affiliateLink,
  affiliateDashboardLink,
  applyAffiliate,
  getAffiliateDashboard,
  adminListAffiliates,
  AFFILIATE_RATE,
  AFFILIATE_BONUS,
} from "@/lib/affiliate";

const rpc = supabase.rpc as unknown as ReturnType<typeof vi.fn>;

describe("affiliate links", () => {
  it("builds the promo link and the private dashboard link", () => {
    expect(affiliateLink("WXYZ1234")).toBe(`${window.location.origin}/a/WXYZ1234`);
    expect(affiliateDashboardLink("tok-1")).toBe(`${window.location.origin}/affiliates/dashboard/tok-1`);
  });
});

describe("applyAffiliate", () => {
  beforeEach(() => rpc.mockReset());

  it("maps form fields to RPC args and returns the result", async () => {
    rpc.mockResolvedValue({ data: { code: "AFF12345", dashboard_token: "tok", existing: false }, error: null });
    const res = await applyAffiliate({
      name: "Jane",
      email: "j@x.com",
      platform: "YouTube",
      audienceSize: "10k",
      promotionPlan: "reviews",
    });
    expect(rpc).toHaveBeenCalledWith("apply_affiliate", {
      p_name: "Jane",
      p_email: "j@x.com",
      p_platform: "YouTube",
      p_audience_size: "10k",
      p_promotion_plan: "reviews",
    });
    expect(res.code).toBe("AFF12345");
    expect(res.dashboard_token).toBe("tok");
  });

  it("passes null for omitted optional fields", async () => {
    rpc.mockResolvedValue({ data: { code: "X", dashboard_token: "t", existing: false }, error: null });
    await applyAffiliate({ name: "Jane", email: "j@x.com" });
    expect(rpc).toHaveBeenCalledWith("apply_affiliate", {
      p_name: "Jane",
      p_email: "j@x.com",
      p_platform: null,
      p_audience_size: null,
      p_promotion_plan: null,
    });
  });

  it("throws on RPC error", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    await expect(applyAffiliate({ name: "x", email: "e@x.com" })).rejects.toBeTruthy();
  });
});

describe("getAffiliateDashboard", () => {
  beforeEach(() => rpc.mockReset());

  it("coerces numeric strings and passes status through", async () => {
    rpc.mockResolvedValue({
      data: {
        name: "Jane",
        email: "j@x.com",
        status: "approved",
        code: "AFF1",
        commission_rate: "30.00",
        flat_bonus: "50.00",
        created_at: "2026-01-01",
        clicks: "5",
        signups: "2",
        conversions: "1",
        commissions: "499.70",
      },
      error: null,
    });
    const d = await getAffiliateDashboard("tok");
    expect(d?.status).toBe("approved");
    expect(d?.commission_rate).toBe(30);
    expect(d?.clicks).toBe(5);
    expect(d?.conversions).toBe(1);
    expect(d?.commissions).toBeCloseTo(499.7, 2);
  });

  it("returns null when the token matches no affiliate", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await getAffiliateDashboard("nope")).toBeNull();
  });
});

describe("adminListAffiliates", () => {
  beforeEach(() => rpc.mockReset());

  it("coerces numeric fields on each row", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          id: "1",
          name: "J",
          email: "j@x.com",
          platform: null,
          audience_size: null,
          promotion_plan: null,
          status: "pending",
          code: "A1",
          commission_rate: "30",
          flat_bonus: "50",
          created_at: "2026",
          clicks: "3",
          signups: "1",
          conversions: "0",
          commissions: "0",
        },
      ],
      error: null,
    });
    const rows = await adminListAffiliates();
    expect(rows).toHaveLength(1);
    expect(rows[0].clicks).toBe(3);
    expect(rows[0].commissions).toBe(0);
    expect(rows[0].status).toBe("pending");
  });
});

describe("affiliate reward constants match the intake", () => {
  it("30% recurring + R50 bonus", () => {
    expect(AFFILIATE_RATE).toBe(30);
    expect(AFFILIATE_BONUS).toBe(50);
  });
});
