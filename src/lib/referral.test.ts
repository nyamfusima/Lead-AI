import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

import {
  referralLink,
  shareLinks,
  maskEmail,
  referralToastDue,
  markReferralToastShown,
  REFERRER_REWARD,
  REFERRED_DISCOUNT,
  REFERRED_TRIAL_DAYS,
} from "@/lib/referral";

describe("referral links & share", () => {
  it("referralLink uses current origin + /ref/{code}", () => {
    expect(referralLink("ABC123")).toBe(`${window.location.origin}/ref/ABC123`);
  });

  it("shareLinks embed the referral URL and target the right hosts", () => {
    const s = shareLinks("ABC123");
    const url = `${window.location.origin}/ref/ABC123`;
    expect(s.whatsapp).toContain("wa.me");
    expect(s.whatsapp).toContain(encodeURIComponent(url));
    expect(s.x).toContain("twitter.com/intent/tweet");
    expect(s.x).toContain(encodeURIComponent(url));
    expect(s.email.startsWith("mailto:")).toBe(true);
    expect(decodeURIComponent(s.email)).toContain(url);
  });
});

describe("maskEmail", () => {
  it("masks the local part", () => {
    expect(maskEmail("john@gmail.com")).toBe("jo**@gmail.com");
    expect(maskEmail("a@b.com")).toBe("a*@b.com");
    expect(maskEmail(null)).toBe("Someone");
  });
});

describe("24h referral toast cooldown", () => {
  it("due initially → not due after showing → due again after 24h", () => {
    expect(referralToastDue()).toBe(true);
    markReferralToastShown();
    expect(referralToastDue()).toBe(false);
    // simulate 25h elapsing
    localStorage.setItem("ar_referral_toast_at", String(Date.now() - 25 * 3600 * 1000));
    expect(referralToastDue()).toBe(true);
  });
});

describe("reward constants match the intake", () => {
  it("R10 referrer / 20% + 14-day referred", () => {
    expect(REFERRER_REWARD).toBe(10);
    expect(REFERRED_DISCOUNT).toBe(20);
    expect(REFERRED_TRIAL_DAYS).toBe(14);
  });
});
