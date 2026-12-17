# AutoReach Implementation - Architectural Analysis Before Phase 1

**Purpose:** Answer 6 critical engineering questions before writing code  
**Status:** Investigation complete, questions answered with evidence

---

## Q1: Concurrency Scope (Per-Search vs Per-Application)

### Evidence from Code

**Application Architecture:**
- **File:** `backend/main.py`
- **Framework:** FastAPI (single-threaded async)
- **Deployment:** Vercel (serverless functions)
- **Concurrency Model:** One FastAPI event loop per function invocation

**Search Implementation:**
- **File:** `backend/services/google_places.py` lines 114-123
- **Current:** `asyncio.gather(*detail_tasks)` creates all 40 tasks in ONE event loop
- **Scope:** Per-search, not per-application

### Critical Discovery: Vercel Serverless Context

```json
// vercel.json
{
  "functions": {
    "api/index.py": {
      "maxDuration": 60
    }
  }
}
```

**What this means:**
- Each request = new function invocation = new Python process
- Each process has its own asyncio event loop
- Semaphore CANNOT be shared across requests
- Semaphore MUST be created per-search

### Implications for Semaphore

**Current Wrong Approach:**
```python
# Global semaphore (WRONG for Vercel)
class GooglePlacesService:
    semaphore = asyncio.Semaphore(10)  # Shared globally
```
Problem: Works locally but won't scale on Vercel. Each invocation is independent.

**Correct Approach:**
```python
# Per-search semaphore (CORRECT for Vercel)
async def search_businesses(industry: str, location: str, limit: int = 40):
    # Create new semaphore for THIS search
    semaphore = asyncio.Semaphore(10)
    
    async def _get_details_bounded(place_id):
        async with semaphore:
            return await place_details(client, place_id)
    
    detail_tasks = [_get_details_bounded(r["place_id"]) for r in text_results]
    all_details = await asyncio.gather(*detail_tasks)
```

### Answer to Q1

**Per-search or per-application?**  
→ **Per-search only.** Each Vercel function invocation is independent. Semaphore must be local to `search_businesses()`.

**Multiple FastAPI workers?**  
→ **Not applicable.** Vercel runs one process per request, not multiple workers.

**Multiple Vercel instances?**  
→ **No problem.** Each instance is independent. Concurrency limits only apply within ONE search request.

---

## Q2: Rate Limiting vs Concurrency

### Definitions

**Concurrency:** Number of simultaneous in-flight requests at any given moment  
Example: "40 requests executing at the same time"

**Request Rate:** Requests per time unit (per second, per minute)  
Example: "10 requests per second"

### How They Differ

```
Timeline with 40 concurrent place_details requests:

Time 0ms: Start 40 requests simultaneously
Time 100ms: All 40 requests complete
Time 100ms: Done (took 100ms total)
Result: 40 requests in 100ms = 400 req/sec BURST

vs

With rate limiting (10 req/sec):
Time 0ms: Start 10 requests
Time 100ms: Finish 10 requests, start next 10
Time 200ms: Finish 20, start 30
Time 400ms: All 40 complete
Result: Smooth 10 req/sec sustained rate
```

### Google Places API Actual Limits

**From Code Inspection:**  
The code doesn't document which limits apply. Unknown from code:

1. **Queries Per Second (QPS) limit** — How many requests/sec are allowed?
2. **Burst limit** — How many simultaneous connections?
3. **Daily quota** — Total requests per day?
4. **429 behavior** — When does rate limit trigger?

**What must be verified externally:**
- Login to Google Cloud Console
- Check API quotas for the project's API key
- Note: Different APIs have different limits

### Why Concurrency Alone is Insufficient

**Current behavior (unbounded concurrency):**
- 40 place_details requests fire simultaneously
- If Google allows 10 req/sec, we burst 40 in ~400ms
- Google sees: 100 req/sec spike
- Response: 429 rate limit error
- Current code: Catches 429 → returns empty dict {} → results look incomplete

**Semaphore (concurrency limit only):**
- Limits to N simultaneous (e.g., 10)
- Still allows burst: 10 requests in ~400ms = 25 req/sec spike
- If Google's burst limit < 25 req/sec, still triggers 429
- Improves from "definitely rate limited" to "maybe rate limited"

**Needed for safe operation:**
1. Concurrency limit (semaphore)
2. Minimum delay between request batches
3. Backoff when receiving 429

### Answer to Q2

**Concurrency vs rate limiting?**  
→ **Both matter, but differently.**
- Semaphore bounds simultaneous requests (concurrency)
- 429 handling needs exponential backoff (rate limiting discipline)
- Current code addresses neither

**Which is appropriate?**  
→ **Start with bounded concurrency (semaphore).** It's the simplest fix for the immediate problem. Add backoff later if 429s persist.

**What to verify externally?**  
→ **Google Cloud Console.** Check:
- QPS quota for Places API
- Burst limit (if documented)
- 429 response behavior
- Current usage patterns

---

## Q3: Error Classification - Actual Exception Handling

### Current Error Handling (Lines 40-45, 83-86)

**Location 1: `_single_text_search()` (lines 40-45)**
```python
async def _single_text_search(client: httpx.AsyncClient, query: str) -> List[Dict[str, Any]]:
    try:
        resp = await client.get(TEXTSEARCH_URL, params={"query": query, "key": API_KEY})
        if resp.status_code != 200:
            logger.warning("TextSearch failed for %r: %s", query, resp.status_code)
            return []  # ← Empty list for ANY error
        return resp.json().get("results", []) or []
    except Exception as e:
        logger.warning("TextSearch exception for %r: %s", query, e)
        return []  # ← Empty list for ANY exception
```

**Location 2: `place_details()` (lines 83-86)**
```python
async def place_details(client: httpx.AsyncClient, place_id: str) -> Dict[str, Any]:
    try:
        resp = await client.get(DETAILS_URL, params=params)
        if resp.status_code != 200:
            logger.warning("PlaceDetails failed: %s", resp.status_code)
            return {}  # ← Empty dict for ANY error
        return resp.json().get("result", {})
    except Exception as e:
        logger.warning("PlaceDetails exception: %s", e)
        return {}  # ← Empty dict for ANY exception
```

### Classification Model Required

**Error Category 1: Rate Limit (HTTP 429)**
- Symptom: `resp.status_code == 429`
- Cause: Too many requests in time window
- Recoverable: Yes (with backoff)
- Action: Retry with exponential backoff
- Current behavior: Returns `[]` or `{}` (silent)

**Error Category 2: HTTP Server Error (5xx)**
- Symptom: `resp.status_code >= 500`
- Cause: Google API down or misbehaving
- Recoverable: Maybe (depends on duration)
- Action: Retry with backoff, or fail fast
- Current behavior: Returns `[]` or `{}` (silent)

**Error Category 3: HTTP Client Error (4xx, excluding 429)**
- Symptom: `resp.status_code in [400, 401, 403, 404]`
- Cause: Invalid API key, invalid parameters, place doesn't exist
- Recoverable: No (unless it's retry-able)
- Action: Fail fast, don't retry
- Current behavior: Returns `[]` or `{}` (silent)

**Error Category 4: Network Exception**
- Symptom: `asyncio.TimeoutError`, `ConnectionError`, `OSError`
- Cause: Network connectivity issue, server not responding
- Recoverable: Maybe
- Action: Retry with backoff
- Current behavior: Returns `[]` or `{}` (silent)

**Error Category 5: JSON Parse Error**
- Symptom: `resp.json()` raises `ValueError` or `JSONDecodeError`
- Cause: Response is not valid JSON (shouldn't happen with Google API)
- Recoverable: No
- Action: Fail fast, log error
- Current behavior: Caught as generic `Exception`, returns `[]` or `{}`

**Error Category 6: Genuine Zero Result (NOT an error)**
- Symptom: `resp.status_code == 200` and `results` is empty
- Cause: No businesses match search criteria
- Recoverable: N/A (not an error)
- Action: Return empty list (correct behavior)
- Current behavior: Returns `[]` (correct)

### How to Avoid Silent Failure

**Current pattern (BROKEN):**
```python
try:
    resp = await client.get(...)
    if resp.status_code != 200:
        return []  # Lost information about error
    return resp.json().get("results", [])
except Exception:
    return []  # Lost information about error
```

Problem: Caller cannot distinguish:
- Zero results (resp.status_code == 200, results == [])
- 429 rate limit (resp.status_code == 429)
- 500 server error (resp.status_code == 500)
- Network timeout (exception before even getting response)

**Correct pattern:**
```python
try:
    resp = await client.get(...)
    
    # Handle specific HTTP errors BEFORE success case
    if resp.status_code == 429:
        raise RateLimitError("Google Places rate limit hit")
    elif resp.status_code >= 500:
        raise APIServerError(f"Google API returned {resp.status_code}")
    elif resp.status_code != 200:
        raise APIClientError(f"Google API returned {resp.status_code}")
    
    # Now we know status code is 200
    return resp.json().get("results", [])  # May be empty (legitimate)
    
except (asyncio.TimeoutError, TimeoutError):
    raise NetworkTimeoutError("Request timed out")
except (ConnectionError, OSError):
    raise NetworkConnectionError("Connection failed")
except (json.JSONDecodeError, ValueError):
    raise InvalidResponseError("Response not valid JSON")
```

### Answer to Q3

**Classification model?**
→ Define 5 error classes: `RateLimitError`, `APIServerError`, `APIClientError`, `NetworkError`, `InvalidResponseError`

**How to prevent silent failure?**
→ Raise exceptions instead of returning empty collections. Only return empty collections for genuine 200 OK with no results.

**Exceptions to catch?**
→ `httpx` exceptions: `TimeoutError`, `ConnectError`, plus `asyncio.TimeoutError`, `json.JSONDecodeError`

---

## Q4: Partial Results - Backward Compatibility

### Current Behavior

**Frontend expects:**
```typescript
// From Dashboard.tsx lines 327-356
const res = await fetch(`/api/search?...`);
if (!res.ok) {
    throw new Error(detail?.detail || `Error: ${res.status}`);
}
const data: SearchResponse = await res.json();
const leads = data.results.map(b => ({
    name: b.business_name,
    address: b.address ?? "",
    phone: b.phone ?? "",
    website: b.website ?? null,
    email: b.email ?? null,
    hasWebsite: b.has_website,
    rating: b.rating ?? null,
    reviewCount: b.review_count ?? null,
    placeId: b.place_id ?? null,
}));
setSearchResults(leads);
```

**Current response schema:**
```python
# From schemas.py
class SearchResponse(BaseModel):
    count: int
    results: List[Business]

class Business(BaseModel):
    place_id: Optional[str] = None
    business_name: str
    phone: Optional[str] = None
    # ... more optional fields
```

### Partial Results Scenario

**Current: 1 place_details fails**
```python
# Current code, place_details returns {}
businesses.append({
    "place_id": r.get("place_id"),
    "business_name": details.get("name") or r.get("name"),  # Uses fallback from text_search
    "phone": details.get("formatted_phone_number"),  # None if details empty
    "phone_intl": details.get("international_phone_number"),  # None
    "address": details.get("formatted_address") or r.get("formatted_address"),  # Fallback
    "website": details.get("website"),  # None if details empty
    "rating": details.get("rating") or r.get("rating"),  # None or fallback
    "review_count": details.get("user_ratings_total") or r.get("user_ratings_total"),  # None
    "email": None,  # Email scraper failed too
})
```

Result: Business returned with many `None` values. Frontend renders with missing data. User doesn't know why.

### Backward Compatibility Options

**Option A: Keep current schema, track failures separately**
```python
class SearchResponse(BaseModel):
    count: int
    results: List[Business]
    # NEW: Track partial failures
    partial_failures: Optional[Dict] = None  # {failed_count, reason}
```

Pros:
- Frontend code unchanged (backward compatible)
- Frontend can read `partial_failures` if present (graceful enhancement)
- Old clients still work

Cons:
- Frontend doesn't know which specific business failed
- Multiple errors aggregated into one message

**Option B: Add status field to Business**
```python
class Business(BaseModel):
    place_id: Optional[str] = None
    business_name: str
    # ... existing fields ...
    # NEW: Track why data might be incomplete
    _detail_status: Optional[str] = None  # "complete", "partial", "failed"
    _detail_error: Optional[str] = None  # "timeout", "rate_limit", etc
```

Pros:
- Each business carries its own status
- Frontend can render "details loading..." for partial results
- More granular than Option A

Cons:
- Schema change, need to test backward compatibility
- Frontend needs to handle new fields

**Option C: Return 206 Partial Success (HTTP semantics)**
```python
# Instead of 200, return 206 Partial Content
# Response includes both successful and failed results
```

Pros:
- HTTP semantics are correct (206 = partial success)
- Clear signal to any HTTP client

Cons:
- Frontend code needs to handle 206 as success (not error)
- May break client libraries expecting 200

### Recommended: Option A (Minimal Change)

**Why:**
- Current frontend expects `SearchResponse` with count + results
- Adding `partial_failures` field is backward compatible (optional)
- Doesn't require schema changes to Business
- Simple to implement

**Implementation:**
```python
class PartialFailure(BaseModel):
    failed_count: int
    failed_place_ids: List[str]  # Which businesses failed
    reason: str  # "timeout", "rate_limit", etc

class SearchResponse(BaseModel):
    count: int
    results: List[Business]
    partial_failures: Optional[PartialFailure] = None

# Frontend can read:
if data.partial_failures:
    console.log(`${data.partial_failures.failed_count} businesses failed to load details`)
else:
    # Normal success
```

### Answer to Q4

**How to preserve successful records?**
→ Current code already does this. If place_details fails, details returns `{}`, but business still returned with fallback values. Can improve by tracking which failed.

**Backward compatibility?**
→ **Option A: Add optional `partial_failures` field.** No breaking change.

**Migration risk?**
→ **Low.** New field is optional. Existing frontend works unchanged. Frontend can enhance to show partial_failures if present.

---

## Q5: Benchmark Design

### Benchmark Specification

**Goal:** Measure latency difference between concurrency limits (1, 2, 5, 10)  
**Methodology:** Mocked Google Places API, controlled latency  
**Measurements:** Total duration, successful results, failed operations, observed concurrency

### Mocked Test Setup

**Mock latencies to simulate:**
1. Fast: Text search 100ms, place_details 50ms
2. Realistic: Text search 500ms, place_details 400ms
3. Slow: Text search 1000ms, place_details 1000ms
4. With failures: 20% of requests return 429

### Test Cases and Expected Results

**Test 1: Single search (semaphore = 1)**
```
Scenario: Search for "plumber in Cape Town"
- 4 text searches: serial await (can't parallelize with semaphore=1)
  Expected: ~500ms × 4 = ~2000ms
- 40 place details: serial (semaphore=1)
  Expected: ~400ms × 40 = ~16000ms
- 20 email scrapings: limited by 10s global timeout
  Expected: ~10000ms (global timeout hit)

Total: ~26-28 seconds (very slow, but no rate limiting)
Concurrency observed: 1 request at a time
Requests to Google: 4 + 40 = 44
Successful: 44 (no failures with mocked success)
```

**Test 2: Single search (semaphore = 10)**
```
Scenario: Search for "plumber in Cape Town"
- 4 text searches: parallel (all 4 at once)
  Expected: ~500ms (all parallel)
- 40 place details: batched in groups of 10
  - Batch 1: 10 requests in ~400ms
  - Batch 2: 10 requests in ~400ms
  - Batch 3: 10 requests in ~400ms
  - Batch 4: 10 requests in ~400ms
  Expected: ~1600ms (4 batches × 400ms)
- 20 email scrapings: limited by 10s timeout
  Expected: ~10000ms

Total: ~12 seconds (much faster)
Concurrency observed: max 10 at once
Requests to Google: 4 + 40 = 44
Successful: 44
```

**Test 3: Two concurrent searches (semaphore = 10 each)**
```
Scenario: 2 users search simultaneously
Search 1: plumber in Cape Town
Search 2: dentist in Johannesburg

- Each search creates its OWN semaphore
- Both can run place_details concurrently
- Total simultaneous to Google: 10 (search 1) + 10 (search 2) = 20

Expected total time: ~12 seconds (not 24, because they overlap)

BUT: If Google rate limits at 15 req/sec:
- Burst of 20 simultaneous from both searches
- Likely triggers 429
- Demonstrates why global rate limiting matters

This reveals the problem: semaphore PER-SEARCH doesn't prevent cross-search bursts.
```

### Benchmark Measurements to Record

```python
class BenchmarkResult:
    test_name: str  # "single_search_sem1", "single_search_sem10", etc
    semaphore_size: int
    concurrency_observed: int  # Peak simultaneous requests
    total_duration_ms: float
    text_search_duration_ms: float
    place_details_duration_ms: float
    email_duration_ms: float
    requests_to_google: int
    successful_requests: int
    failed_requests: int
    rate_limit_errors: int (429 count)
    timeout_errors: int
    results_returned: int
    partial_failures: int
```

### Number of Repetitions

**Recommendation: 3-5 runs per configuration**

Why:
- 1 run: Too variable (network jitter matters)
- 3 runs: Good balance (shows variance, identifies outliers)
- 5 runs: Over-testing (diminishing returns)
- 10+ runs: Only if statistical significance required

**Acceptable variance:** ±10% between runs

If variance > 20%, indicates:
- Mocked latencies too random (fix: use deterministic delays)
- System has competing background tasks (fix: isolate test environment)

### Benchmark Tool: pytest-benchmark or custom

**Option 1: pytest-benchmark**
```bash
pytest backend/tests/test_benchmarks.py -v --benchmark-only
# Automatically repeats, calculates median/stddev
```

**Option 2: Custom timer**
```python
import time
start = time.time()
result = await search_businesses(...)
elapsed = time.time() - start
```

Recommendation: **Custom timer** (simpler, more transparent for this use case)

### Answer to Q5

**Concurrency limits to test?**
→ 1, 2, 5, 10 (and maybe 15 if testing "where does it break?")

**Expected results?**
→ Semaphore size 10: ~12-14s single user, ~20-25s two users (might hit rate limit)

**Repetitions needed?**
→ 3-5 runs per configuration, record median + stddev

**Measurements?**
→ Total duration, peak concurrency, success/fail counts, specific phase timing

---

## Q6: Recommended Implementation Scope

### Minimal Coherent Set of Changes

**Goal:** Demonstrate advanced engineering with smallest change set  
**Constraint:** Must be production-safe, not toy code  
**Success:** 429 rate limits properly handled, single-user latency improved

### Phase 1A: Core Fix (10-12 hours) - ESSENTIAL

**1. Add semaphore to place_details**
- File: `backend/services/google_places.py` lines 114-123
- Change: Wrap detail requests with bounded semaphore (size 10)
- Effort: 2h (1h code, 1h testing)
- Risk: Low (isolated change)

**2. Classify errors (don't swallow)**
- File: `backend/services/google_places.py` lines 40-45, 83-86
- Change: Raise exceptions instead of returning empty collections
- Effort: 2h (1h code, 1h testing)
- Risk: Medium (changes error contract)

**3. Update router error handling**
- File: `backend/routers/search.py` lines 25-35
- Change: Catch specific exceptions, return appropriate HTTP status
- Effort: 2h (1h code, 1h testing)
- Risk: Medium (HTTP status changes)

**4. Update response schema**
- File: `backend/schemas.py`
- Change: Add optional `error` and `partial_failures` fields
- Effort: 1h (backward compatible)
- Risk: Low (optional fields)

**5. Update frontend error handling**
- File: `src/pages/Dashboard.tsx` lines 322-370
- Change: Distinguish 429 from 500 from timeout errors
- Effort: 1.5h (1h code, 0.5h testing)
- Risk: Low (enhancement, not breaking)

**6. Add error handling tests**
- Files: New `backend/tests/test_error_classification.py`
- Cases: Verify 429→HTTP 429, 500→HTTP 502, zero results→HTTP 200 with count=0
- Effort: 2.5h (1.5h code, 1h integration)
- Risk: Low (test-only)

**Total Phase 1A: 11 hours**

**Deliverable:** 
- ✅ 429 rate limits return HTTP 429 (not 200 with empty results)
- ✅ Single-user latency unchanged (semaphore not bottleneck yet)
- ✅ Errors properly classified and visible
- ✅ All tests passing

### Phase 1B: Performance Baseline (Optional for MVP, 4-6 hours)

**7. Build mocked benchmark framework**
- File: New `backend/tests/test_benchmark_mocked.py`
- Mocks: Google Places API with controllable latency/failure rate
- Tests: Semaphore sizes 1, 5, 10; record latency/concurrency
- Effort: 3h (code), 2h (run and analyze)
- Risk: Low (test-only)

**Deliverable:**
- ✅ Baseline measurements established
- ✅ Semaphore size 10 shows ~12s for single user (mocked)
- ✅ No regression in latency vs before
- ✅ Reproducible benchmark for future tuning

### What to DEFER (Not Phase 1)

**Phase 2: Retry Logic with Backoff**
- Why defer: Only needed if 429s persist after semaphore
- Effort: 4-6h
- Trigger: Monitor 429 error rates post-deployment

**Phase 3: Global Rate Limiter**
- Why defer: Per-search semaphore solves immediate problem
- Only needed if multiple concurrent users cause problems
- Effort: 6-8h (requires shared state coordination)
- Trigger: Performance testing shows cross-search bursts problematic

**Phase 4: Email Scraping Optimization**
- Why defer: Already has timeout protection
- Not blocking current problems
- Effort: 2-4h
- Trigger: If email data becomes critical feature

### Exact Files and Tests

**Files to modify:**
1. `backend/services/google_places.py` — Add semaphore, raise exceptions
2. `backend/routers/search.py` — Catch exceptions, return error codes
3. `backend/schemas.py` — Add error field (optional)
4. `src/pages/Dashboard.tsx` — Distinguish error types
5. `backend/tests/test_error_classification.py` — NEW, error handling tests

**Files to create (optional):**
6. `backend/tests/test_benchmark_mocked.py` — Benchmark framework (if doing Phase 1B)

### Measurable Acceptance Criteria

**After Phase 1A (must have):**
- [ ] Retrieve `GET /search?industry=X&location=Y` with 429 response code
  - Expected: HTTP 429, JSON with error code "rate_limited"
  - Current: HTTP 200, empty results
- [ ] Retrieve with 500 error response code
  - Expected: HTTP 502, JSON with error code "api_error"
  - Current: HTTP 200, empty results
- [ ] Zero genuine results (no businesses found)
  - Expected: HTTP 200, count=0
  - Current: HTTP 200, count=0 (unchanged, correct)
- [ ] Single-user latency within 5% of before
  - Measure: Time `GET /search` with mocked API
  - Expected: <1s additional overhead from semaphore
- [ ] All error handling tests passing
  - Command: `pytest backend/tests/test_error_classification.py -v`

**After Phase 1B (nice to have):**
- [ ] Benchmark shows semaphore=10 at ~12-15s for single user (mocked)
- [ ] No latency regression vs semaphore=0 (unbounded)
- [ ] Measurements repeatable (variance <10%)

### Answer to Q6

**Minimal coherent scope?**
→ **Phase 1A only: Semaphore + error classification + tests (11 hours)**

**Files to modify?**
→ 5 files: `google_places.py`, `search.py`, `schemas.py`, `Dashboard.tsx`, + 1 new test file

**What to defer?**
→ Retry logic, global rate limiter, email optimization — trigger later based on monitoring

**Acceptance criteria?**
→ 429 returns HTTP 429 (not 200), zero results return HTTP 200 with count=0, latency unchanged

**Risk level?**
→ Medium (HTTP status changes require frontend coordination), but changes are well-scoped

---

## Summary: Refined Implementation Plan

| Question | Answer | Evidence |
|----------|--------|----------|
| **Scope (per-search vs app)** | Per-search only | Vercel serverless, each invocation independent |
| **Rate limiting mechanism** | Bounded concurrency first | Semaphore (simplest), backoff later if needed |
| **Error classification** | 5 error classes | Raise exceptions, don't return empty collections |
| **Partial results** | Add optional field | Backward compatible, doesn't break frontend |
| **Benchmarking** | 3-5 runs, sem 1/5/10 | Record latency, concurrency, success/fail counts |
| **Recommended scope** | Phase 1A (11h) | Semaphore + error classification + tests |

**Next step:** Code implementation using `PHASE1_QUICK_REFERENCE.md` as guide

**Risk mitigation:**
- Change per-search semaphore, not global
- Add optional response fields (backward compatible)
- Comprehensive error handling tests
- Benchmark before/after

**Production readiness:**
- Isolated changes (can roll back individually)
- Proper error classification (users see useful messages)
- Graceful degradation (partial results still return data)
- Measurable improvements (can verify in staging)
