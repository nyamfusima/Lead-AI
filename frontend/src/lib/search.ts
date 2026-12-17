import { API_URL } from "@/lib/api";
import type { Lead } from "@/components/ResultsTable";

/** Raw business record returned by the FastAPI /search endpoint. */
export interface SearchBusiness {
  place_id?: string | null;
  business_name: string;
  address: string | null;
  phone: string | null;
  phone_intl?: string | null;
  website: string | null;
  email: string | null;
  has_website: boolean;
  rating?: number | null;
  review_count?: number | null;
}

export interface SearchResponse {
  count: number;
  results: SearchBusiness[];
  /** Optional (newer backends): some upstream calls failed. */
  partial?: boolean;
  warnings?: string[];
}

export type SearchErrorKind = "timeout" | "rate_limited" | "auth" | "upstream" | "network" | "bad_request" | "server";

export class SearchError extends Error {
  constructor(public kind: SearchErrorKind, message: string, public status?: number) {
    super(message);
    this.name = "SearchError";
  }
}

export interface SearchOutcome {
  leads: Lead[];
  partial: boolean;
  warnings: string[];
}

/** Human-facing copy for each failure kind (title + guidance). */
export const SEARCH_ERROR_COPY: Record<SearchErrorKind, { title: string; hint: string }> = {
  timeout: {
    title: "The search timed out",
    hint: "Large searches can take a while. Try again, or narrow the location (e.g. a suburb instead of a whole city).",
  },
  rate_limited: {
    title: "Too many searches right now",
    hint: "The business data provider is rate-limiting requests. Wait a minute and try again.",
  },
  auth: {
    title: "Your session couldn't be verified",
    hint: "Sign out and back in, then run the search again.",
  },
  upstream: {
    title: "The business data provider returned an error",
    hint: "This is not an empty result. The lookup failed upstream. Please try again shortly.",
  },
  network: {
    title: "Couldn't reach AutoReach",
    hint: "Check your connection and try again.",
  },
  bad_request: {
    title: "That search couldn't be run",
    hint: "Check the industry and location and try again.",
  },
  server: {
    title: "Something went wrong on our side",
    hint: "The search didn't complete. Please try again.",
  },
};

// Slightly under Vercel's 60s function limit so we report a timeout ourselves
// instead of hanging on a connection the platform has already killed.
const CLIENT_TIMEOUT_MS = 58_000;

export function toLead(b: SearchBusiness): Lead {
  return {
    name: b.business_name,
    address: b.address ?? "",
    phone: b.phone ?? "",
    website: b.website ?? null,
    email: b.email ?? null,
    hasWebsite: b.has_website,
    rating: b.rating ?? null,
    reviewCount: b.review_count ?? null,
    placeId: b.place_id ?? null,
    phoneIntl: b.phone_intl ?? null,
  };
}

function classifyStatus(status: number): SearchErrorKind {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limited";
  if (status === 504 || status === 408) return "timeout";
  if (status === 502 || status === 503) return "upstream";
  if (status >= 400 && status < 500) return "bad_request";
  return "server";
}

/**
 * Run a lead search. Resolves only for a genuine success (which may be
 * empty or partial); every failure rejects with a typed SearchError.
 */
export async function runSearch(industry: string, location: string, limit = 40): Promise<SearchOutcome> {
  const url = `${API_URL}/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}&limit=${limit}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer mock-user" },
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if (controller.signal.aborted) throw new SearchError("timeout", SEARCH_ERROR_COPY.timeout.title);
    throw new SearchError("network", SEARCH_ERROR_COPY.network.title);
  }
  clearTimeout(timer);

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const kind = classifyStatus(res.status);
    const detail = typeof body?.detail === "string" ? body.detail : SEARCH_ERROR_COPY[kind].title;
    throw new SearchError(kind, detail, res.status);
  }

  const data = (await res.json().catch(() => null)) as SearchResponse | null;
  if (!data || !Array.isArray(data.results)) {
    // A 200 with an unreadable body is a failure, not "zero results".
    throw new SearchError("server", "The server returned an unexpected response.");
  }

  return {
    leads: data.results.map(toLead),
    partial: Boolean(data.partial),
    warnings: data.warnings ?? [],
  };
}
