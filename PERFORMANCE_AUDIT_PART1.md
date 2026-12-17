# AutoReach Performance & Reliability Engineering Audit
## Part 1: Executive Summary & Architecture

**Investigation Date:** December 6, 2024  
**Scope:** Complete lead-search pipeline from frontend to Google Places API  
**Status:** Investigation Only — No Code Changes  

---

## 1. Executive Summary

AutoReach's lead-search pipeline exhibits a critical **failure-masking vulnerability** where Google Places API errors are silently swallowed and returned as apparently successful searches with zero results. Users cannot distinguish between:

1. **Genuine zero-result searches** (industry/location combination has no matching businesses)
2. **API failures** (Google Places returned an error or timed out)
3. **Network failures** (backend unreachable)

### Key Findings

| Issue | Severity | Impact | Current State |
|-------|----------|--------|---------------|
| **API failures appear as empty results** | 🔴 Critical | Users cannot retry failed searches; data loss | Swallowed silently in `_single_text_search()` |
| **High request fan-out per search** | 🟠 High | 1 user search = 4 text-searches + N detail + N email scrapes | Sequential + concurrent mishmash |
| **No retry logic for transient failures** | 🟠 High | Single timeout ends entire search | No exponential backoff |
| **Email scraping lacks deadline safety** | 🟡 Medium | Unbounded latency per business | Hardcoded 10s overall timeout |
| **No request counting or quota tracking** | 🟡 Medium | Risk of quota exhaustion | Blind to consumption |
| **Partial success not surfaced** | 🟠 High | 50% success = 100% failure UX | No distinction between empty and partial |
| **Search endpoint returns 502 on any error** | 🟡 Medium | Misleading status codes | Same code for timeout and misconfiguration |

---

## 2. Verified Architecture & Request Flow

### 2.1 Frontend Search Initiation

**File:** `src/pages/Dashboard.tsx:290-385`  
**Function:** `handleSearch(industry, location)`

```
User Input → SearchForm.tsx
              ↓
         industry, location
              ↓
         Dashboard.handleSearch()
              ↓
         fetch(`${API_URL}/search?industry=...&location=...`)
              ↓
         Authorization: Bearer mock-user (dev) or real JWT (prod)
```

**Critical Detail:**  
- `API_URL` defaults to relative path (same-origin rewrites on Vercel)
- For localhost dev: `VITE_API_URL=http://localhost:8001`
- **Line 338:** Response is checked with `!res.ok`, but only for HTTP status
- **Lines 365-372:** Error handling distinguishes `TypeError` (network) from server errors, but cannot distinguish **API error from zero-result success**

### 2.2 Backend Search Endpoint

**File:** `backend/routers/search.py:21-33`

```python
@router.get("/search", response_model=SearchResponse)
async def search(
    industry: str = Query(...),
    location: str = Query(...),
    limit: int = Query(40, ge=1, le=60),
    _user: dict = Depends(get_current_user),
):
    try:
        businesses = await search_businesses(industry, location, limit=limit)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    results = [Business(**b) for b in businesses]
    return SearchResponse(count=len(results), results=results)
```

**Key Observations:**
- **Line 29-32:** ANY `RuntimeError` → HTTP 502. No distinction between:
  - `GOOGLE_PLACES_API_KEY not set` (config error → 503)
  - `Google Places returned 500` (transient → 502 is correct, but should retry)
  - `Timeout` (transient → 502)
  - `Genuine zero results` (success → 200 OK, `count=0`)

### 2.3 Google Places Text Search

**File:** `backend/services/google_places.py:30-55`

```python
async def _single_text_search(client: httpx.AsyncClient, query: str) -> List[Dict[str, Any]]:
    try:
        resp = await client.get(TEXTSEARCH_URL, params={"query": query, "key": API_KEY})
        if resp.status_code != 200:
            logger.warning("TextSearch failed for %r: %s", query, resp.status_code)
            return []  # ⚠️ SILENT FAILURE: 403, 500, 429 all become empty list
        return resp.json().get("results", []) or []
    except Exception as e:
        logger.warning("TextSearch exception for %r: %s", query, e)
        return []  # ⚠️ TIMEOUT, NETWORK ERROR become empty list


async def text_search(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    """Fetch up to `limit` unique businesses by merging parallel query variations."""
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    queries = _query_variations(industry, location)
    async with httpx.AsyncClient(timeout=20.0) as client:
        result_lists = await asyncio.gather(*[_single_text_search(client, q) for q in queries])
    # ... deduplication logic ...
    return merged
```

**Critical Issues:**

1. **Lines 32-35:** HTTP errors (403 Forbidden, 500 Server Error, 429 Too Many Requests) **silently return `[]`**
   - Google Places API returning 403 (invalid key) is indistinguishable from zero results
   - 429 (rate limit) is indistinguishable from zero results

2. **Lines 38-39:** Exceptions (timeout, network error) **silently return `[]`**
   - `httpx` timeout (20s per request) → empty list → user sees "no businesses found"

3. **Line 48:** `asyncio.gather()` without `return_exceptions=True`
   - If ANY query throws an unhandled exception, entire search fails
   - Current wrapping prevents this, but it's fragile

4. **Query Variations (line 16-24):** 4 parallel text searches per user query
   - If 2 fail (error) and 2 succeed (zero results), **user gets zero results**
   - No way to know 2 queries failed

### 2.4 Business Details Enrichment

**File:** `backend/services/google_places.py:56-84, 127-157`

```python
async def place_details(client: httpx.AsyncClient, place_id: str) -> Dict[str, Any]:
    # ...
    try:
        resp = await client.get(DETAILS_URL, params=params)
        if resp.status_code != 200:
            logger.warning("PlaceDetails failed: %s", resp.status_code)
            return {}  # ⚠️ SILENT: Failed detail = empty dict
        return resp.json().get("result", {})
    except Exception as e:
        logger.warning("PlaceDetails exception: %s", e)
        return {}  # ⚠️ SILENT: Timeout = empty dict


async def search_businesses(industry: str, location: str, limit: int = 40):
    text_results = await text_search(industry, location, limit=limit)
    
    # Fetch all place details concurrently
    async with httpx.AsyncClient(timeout=15.0) as client:
        detail_tasks = [
            place_details(client, r["place_id"]) if r.get("place_id") else asyncio.sleep(0, result={})
            for r in text_results
        ]
        all_details = await asyncio.gather(*detail_tasks)
    
    businesses = []
    for r, details in zip(text_results, all_details):
        businesses.append({
            "place_id": r.get("place_id"),
            "business_name": details.get("name") or r.get("name"),  # ⚠️ Falls back to text-search name
            # ... other fields with fallbacks ...
        })
    
    # Scrape emails from all websites concurrently
    websites = [b["website"] for b in businesses]
    emails = await scrape_emails_bulk(websites)
    for b, email in zip(businesses, emails):
        b["email"] = email
    
    return businesses
```

**Key Observations:**

- **Lines 76-83:** Failed detail fetch (HTTP error or timeout) → empty dict `{}`
- **Line 142-153:** Business constructed with fallbacks — if detail fails, uses text-search data
  - e.g., `details.get("name") or r.get("name")` — user won't know if phone is missing due to API error or genuinely absent
- **Line 157:** Email scraping happens on ALL businesses regardless of detail-fetch success
- Partial failure is **not propagated to caller** — returns partial-success as if it's complete

### 2.5 Email Scraping

**File:** `backend/services/email_scraper.py:94-109`

```python
async def scrape_emails_bulk(
    websites: list,
    per_site_timeout: float = 5.0,
    overall_timeout: float = 10.0,
) -> list:
    """Scrape emails for a list of website URLs concurrently."""
    results: list = [None] * len(websites)
    indexed = [(i, w) for i, w in enumerate(websites) if w]
    
    async with httpx.AsyncClient(headers=_HEADERS, verify=False, timeout=6.0) as client:
        async def run(i: int, website: str) -> None:
            try:
                results[i] = await asyncio.wait_for(_scrape_one(client, website), timeout=per_site_timeout)
            except Exception:
                results[i] = None

        tasks = [asyncio.create_task(run(i, w)) for i, w in indexed]
        _done, pending = await asyncio.wait(tasks, timeout=overall_timeout)  # ⚠️ 10s hard cutoff
        for t in pending:
            t.cancel()
        if pending:
            await asyncio.gather(*pending, return_exceptions=True)
    
    return results  # Unfinished sites = None
```

**Key Observations:**

- **Line 108:** 10-second overall timeout across ALL sites
  - If you have 100 leads, only ~20 sites get 5s per site
  - Late sites are killed mid-scrape
- **Line 100-104:** Per-site timeout is 5s, but client timeout is 6s (redundant layers)
- **Line 103:** Errors are silently swallowed — `results[i] = None`
- No distinction between timeout, network error, 404, SSL error, etc.

### 2.6 Frontend Error Handling

**File:** `src/pages/Dashboard.tsx:337-376`

```typescript
const handleSearch = async (industry: string, location: string) => {
    setIsSearching(true);
    setLastQuery({ industry, location });

    try {
      const url = `${API_URL}/search?industry=${encodeURIComponent(industry)}&location=${encodeURIComponent(location)}&limit=40`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer mock-user",
        },
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => null);
        throw new Error(detail?.detail || `The server returned an error (${res.status}).`);
      }

      const data: SearchResponse = await res.json();

      const leads: Lead[] = data.results.map((b) => ({
        name: b.business_name,
        // ...
      }));

      setSearchResults(leads);
      // ... success handling ...
    } catch (err) {
      console.error(err);
      const isNetwork = err instanceof TypeError; // fetch rejected
      toast({
        title: "Search failed",
        description: isNetwork
          ? "Couldn't reach the server. It may have timed out. Please try again."
          : err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };
```

**Critical Issue:**

- **Line 352:** `if (!res.ok)` catches HTTP errors (400, 500, 502, etc.)
  - 502 "API unavailable" → shows server error message → user **might retry**
- **But**: If backend returns HTTP 200 with `count: 0`, frontend **does not show any error**
  - User sees empty list and assumes the search worked
  - No "Search found 0 results" message — just silence

**Missing UI Signal:**
- No distinction between "0 results found (genuine)" and "API error returned as 0 results"
- No "X out of Y details failed" indicator

---

## 3. Current Failure-Handling Weaknesses

### 3.1 Silent Failure Classification

| Failure Type | Current Handling | User Sees | Reality |
|--------------|------------------|-----------|---------|
| Google Places API key invalid | 502 error | "Server error" | Recoverable only by restart |
| Google Places rate-limited | Empty list | "0 results found" | Should retry later |
| Google Places timeout (20s) | Empty list | "0 results found" | Transient, should retry |
| All 4 text-search variants fail | Empty list | "0 results found" | Genuine failure |
| 2 of 4 text-search variants fail | Partial results | "Found N results" | Incomplete, user doesn't know |
| Business detail fetch fails | Partial data | "Loaded lead" | Missing info undetected |
| Email scraping times out | Null email | "No email found" | Actually timeout |
| Network timeout (backend) | TypeError | "Couldn't reach server" | ✓ Correct classification |

### 3.2 Error Categories Not Surfaced

**Configuration Errors** (should be 503 Service Unavailable)
- Missing `GOOGLE_PLACES_API_KEY` → currently 502
- Missing `OPENAI_API_KEY` → correctly 503 in `/script` endpoint

**Quota/Rate Limit Errors** (should be 429 Too Many Requests with Retry-After header)
- Google Places 429 → currently returns `[]` and 200 OK
- Backend should track consumption and pre-emptively reject at quota

**Transient Errors** (should be retried with exponential backoff)
- Timeouts → currently fatal
- 503 Service Unavailable → currently fatal
- 502 Bad Gateway → currently fatal

**Partial Success** (should be surfaced to user)
- 2 text-search variants succeed, 2 fail → user gets partial list unaware
- 80 of 100 detail fetches succeed → all 100 returned, 20 missing data

### 3.3 Specific Code Locations

| File | Function | Line(s) | Issue |
|------|----------|---------|-------|
| `backend/services/google_places.py` | `_single_text_search()` | 32-39 | HTTP errors & exceptions → `[]` |
| `backend/services/google_places.py` | `place_details()` | 76-83 | HTTP errors & exceptions → `{}` |
| `backend/services/google_places.py` | `search_businesses()` | 157-158 | Partial success merged silently |
| `backend/services/email_scraper.py` | `scrape_emails_bulk()` | 100-109 | Timeout kills late jobs, no distinction |
| `backend/routers/search.py` | `search()` | 29-32 | All errors → 502 (should be 503 for config) |
| `src/pages/Dashboard.tsx` | `handleSearch()` | 350-376 | Zero results not distinguished from error |

---

## 4. Performance Bottlenecks & Request Fan-Out

### 4.1 Search Pipeline Request Flow

```
1 user search("plumber", "Cape Town")
  ↓
  └─ 4 × Text-Search (parallel)
     ├─ "plumber in Cape Town"
     ├─ "plumber Cape Town"
     ├─ "best plumber in Cape Town"
     └─ "plumber near Cape Town"
     
     Dedup & merge (keep first 40 unique)
     ↓
  └─ 40 × Place Details (parallel, 15s timeout)
     ├─ Fetch name, phone, address, website, rating, reviews_count
     ├─ 15s httpx timeout
     └─ Concurrent requests limited by httpx (default 100 max connections)
     
     ↓
  └─ 40 × Email Scraping (parallel, 10s TOTAL)
     ├─ Per-site: 5s timeout, 3 pages (/, /contact, /contact-us)
     ├─ 10s HARD CUTOFF across all 40 sites
     └─ Unfin ished sites = None

Returns 40 leads (or fewer if detail/email scraping incomplete)
```

### 4.2 Request Counting

**Per User Search:**

| Request Type | Count | Timeout | Total |
|--------------|-------|---------|-------|
| Text Search | 4 | 20s each (parallel) | ~20s max |
| Place Details | ~40 | 15s parallel | ~15s max |
| Email Scraping | ~120 (3 URLs × 40 leads) | 5s per site, 10s total | ~10s max |
| **Total HTTP Requests** | **164** | — | **~45s wall-time** |
| **Total Concurrent Requests** | **Peak: 40 + 10-15 email scrapers** | — | — |

### 4.3 Timeline & Bottlenecks

```
t=0s     ├─ 4 text-searches start (parallel, timeout 20s)
         │
t=0-20s  ├─ Waiting for text-search responses
         │  ├─ Typical: 2-5s each
         │  └─ Worst: 20s timeout or one slow API
         │
t=≈5s    ├─ 40 place-detail requests start (httpx timeout 15s)
         │  └─ Concurrent limit: httpx default ~100 connections OK
         │
t=5-20s  ├─ Waiting for place details
         │  ├─ Typical: 1-3s each
         │  └─ Worst: 15s timeout per detail
         │
t=≈20s   ├─ 40 × 3 email-scrape requests start (10s overall budget)
         │  ├─ First 5-8 sites finish cleanly
         │  └─ Last 10+ sites CANCELLED at t=30s hard cutoff
         │
t=30s+   └─ Total response ready

**Bottleneck:** Email scraping 10s overall timeout is the killer
```

### 4.4 Expensive Operations

**1. Text-Search Variants**
- 4 queries for the same intent
- **Why:** Legacy `next_page_token` unreliable, so fan-out to surface more unique results
- **Cost:** 4 API calls per search
- **Alternative:** Could use pagination if Google Places API supports it, or use single refined query

**2. Place Details (Concurrent but Unbounded)**
- 40 parallel requests to Google Places Details endpoint
- **Cost:** 40 quota points per search
- **Alternative:** Batch into fewer requests if API supports, or implement bounded concurrency (8 at a time)

**3. Email Scraping (10s Overall Timeout)**
- 3 URLs × 40 leads = 120 HTTP requests to random websites
- **Cost:** 120 requests + potential rate-limit from scraped sites
- **Issue:** 10s overall timeout is arbitrary; scraping late sites gets killed
- **Alternative:** Implement per-site circuit breaker; allow longer overall budget; use email validation API instead

**4. No Request Deduplication Across Calls**
- If user searches twice for "plumber Cape Town", all 164 requests repeat
- **Cost:** Doubled consumption
- **Alternative:** Cache results for 1-24 hours per user/query

### 4.5 Concurrency Issues

**Current Approach: Mixed Sequential & Concurrent**

```
Text-search:     4 parallel (via asyncio.gather)
Place details:   ~40 parallel (via asyncio.gather)
Email scraping:  ~15 parallel (via asyncio.gather, but 10s hard cutoff)
```

**Problems:**

1. **Unbounded place-detail concurrency** 
   - 40 concurrent requests to Google Places
   - If rate limited, all 40 fail simultaneously
   - No backoff, no retry

2. **Email scraping unfair deadline**
   - Late sites get <1s each, early sites get 5s each
   - Should use pool-based concurrency (e.g., 5 workers at a time)

3. **No connection reuse across search phases**
   - New `httpx.AsyncClient` for text-search, details, reviews, email
   - Each creates fresh connection pool
   - Inefficient for multiple searches in sequence

---

(Continued in Part 2...)
