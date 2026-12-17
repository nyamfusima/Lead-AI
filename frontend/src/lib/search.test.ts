import { describe, it, expect, vi, afterEach } from "vitest";
import { runSearch, SearchError } from "@/lib/search";

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

const biz = { business_name: "A", address: null, phone: null, website: null, email: null, has_website: false };

afterEach(() => vi.unstubAllGlobals());

async function kindOf(p: Promise<unknown>) {
  try {
    await p;
    return "resolved";
  } catch (e) {
    return e instanceof SearchError ? e.kind : "other";
  }
}

describe("runSearch outcome classification", () => {
  it("success with results", async () => {
    vi.stubGlobal("fetch", vi.fn(() => json(200, { count: 1, results: [biz] })));
    const r = await runSearch("x", "y");
    expect(r.leads).toHaveLength(1);
    expect(r.partial).toBe(false);
  });

  it("genuine zero results resolves with an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn(() => json(200, { count: 0, results: [] })));
    const r = await runSearch("x", "y");
    expect(r.leads).toEqual([]);
  });

  it("partial results carry warnings", async () => {
    vi.stubGlobal("fetch", vi.fn(() => json(200, { count: 1, results: [biz], partial: true, warnings: ["2 of 4 failed"] })));
    const r = await runSearch("x", "y");
    expect(r.partial).toBe(true);
    expect(r.warnings).toEqual(["2 of 4 failed"]);
  });

  it.each([
    [502, "upstream"],
    [503, "upstream"],
    [504, "timeout"],
    [429, "rate_limited"],
    [401, "auth"],
    [403, "auth"],
    [422, "bad_request"],
    [500, "server"],
  ])("HTTP %i rejects as %s (never as empty success)", async (status, kind) => {
    vi.stubGlobal("fetch", vi.fn(() => json(status, { detail: "nope" })));
    expect(await kindOf(runSearch("x", "y"))).toBe(kind);
  });

  it("a network failure rejects as network", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    expect(await kindOf(runSearch("x", "y"))).toBe("network");
  });

  it("a 200 with a malformed body is a failure, not zero results", async () => {
    vi.stubGlobal("fetch", vi.fn(() => json(200, { error: "weird" })));
    expect(await kindOf(runSearch("x", "y"))).toBe("server");
  });

  it("surfaces the backend detail message", async () => {
    vi.stubGlobal("fetch", vi.fn(() => json(502, { detail: "Google Places request failed (REQUEST_DENIED)." })));
    await expect(runSearch("x", "y")).rejects.toThrow("REQUEST_DENIED");
  });
});
