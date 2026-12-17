# Architecture Questions - Quick Answers

**6 Critical Engineering Questions**  
**Answered with Repository Evidence**  
**Ready for Implementation**

---

## Q1: Concurrency Scope (Per-Search or Per-Application?)

### Question
- Is the 40 concurrent limit per individual search or across the entire application?
- Would an asyncio.Semaphore be shared across multiple users?
- Would it remain effective across multiple FastAPI workers or Vercel instances?

### Answer: PER-SEARCH ONLY

**Why:**
- **Deployment:** Vercel serverless (see `vercel.json` - `maxDuration: 60`)
- **Architecture:** Each HTTP request = new Python process = new asyncio event loop
- **Consequence:** Semaphore cannot be shared globally

**Correct Implementation:**
```python
# Location: search_businesses() function in google_places.py

async def search_businesses(industry: str, location: str, limit: int = 40):
    # Create new semaphore FOR THIS SEARCH
    semaphore = asyncio.Semaphore(10)
    
    # Detail tasks use the semaphore
    async def _get_details_bounded(place_id):
        async with semaphore:
            return await place_details(client, place_id)
    
    # Rest of function...
```

**Multiple concurrent users?** No problem. Each creates their own semaphore.

**Multiple Vercel instances?** No problem. Each is independent.

---

## Q2: Rate Limiting vs Concurrency

### Question
- Explain the difference between limiting in-flight requests and enforcing requests per second
- Which mechanism is appropriate?
- What must be verified externally?

### Answer: START WITH CONCURRENCY (SEMAPHORE), ADD RATE LIMITING IF NEEDED

**Difference:**

**Concurrency (Semaphore):**
- Limits number of simultaneous requests at any moment
- Example: Semaphore=10 means max 10 requests executing at once
- Current burst: All 10 fire in 400ms = 25 req/sec spike
- Simple to implement

**Rate Limiting (Backoff):**
- Limits requests per unit time (per second, per minute)
- Example: 5 requests per second sustained
- Spreads requests evenly over time
- More complex to implement

**Which is appropriate?**
→ **Semaphore first.** Addresses immediate problem (unbounded 40 concurrent).

→ **Backoff second.** Add after measuring if 429s still occur with semaphore=10.

**What Google API actually limits:**
Must verify externally (requires Google Cloud Console access):
- QPS (Queries Per Second) limit
- Burst limit (simultaneous connections allowed)
- Daily quota (total requests per day)
- 429 response behavior

**Current code doesn't document any of this.** Must check Google Console.

---

## Q3: Error Classification

### Question
- Inspect exact exception and response handling at identified lines
- Propose classification model
- How to avoid turning failures into successful empty results?

### Answer: CLASSIFY 5 ERROR TYPES, RAISE EXCEPTIONS

**Current Broken Behavior (Lines 40-45, 83-86):**

Location 1: `_single_text_search()`
```python
try:
    resp = await client.get(TEXTSEARCH_URL, ...)
    if resp.status_code != 200:
        logger.warning("TextSearch failed: %s", resp.status_code)
        return []  # Lost information!
    return resp.json().get("results", [])
except Exception as e:
    logger.warning("TextSearch exception: %s", e)
    return []  # Lost information!
```

Location 2: `place_details()`
```python
try:
    resp = await client.get(DETAILS_URL, ...)
    if resp.status_code != 200:
        logger.warning("PlaceDetails failed: %s", resp.status_code)
        return {}  # Lost information!
    return resp.json().get("result", {})
except Exception as e:
    logger.warning("PlaceDetails exception: %s", e)
    return {}  # Lost information!
```

**Problem:** All errors (429, 500, timeout, network) return empty collection. Can't distinguish.

**Classification Model (5 Types):**

| Error Type | HTTP Status | Cause | Recoverable | Action |
|---|---|---|---|---|
| **RateLimitError** | 429 | Too many requests | Yes | Retry with backoff |
| **APIServerError** | 5xx | Google down/misbehaving | Maybe | Retry with backoff |
| **APIClientError** | 4xx (not 429) | Invalid parameters, missing key | No | Fail fast |
| **NetworkError** | (no response) | Timeout, connection failed | Maybe | Retry with backoff |
| **InvalidResponseError** | (unparseable) | Response not valid JSON | No | Fail fast |

**How to Avoid Silent Failure:**

```python
# WRONG (current code):
except Exception:
    return []  # Caller doesn't know what happened

# RIGHT (proposed code):
if resp.status_code == 429:
    raise RateLimitError("Rate limited by Google Places API")
elif resp.status_code >= 500:
    raise APIServerError(f"Google API error: {resp.status_code}")
elif resp.status_code != 200:
    raise APIClientError(f"Invalid status: {resp.status_code}")

# Only return empty collection if we know it's legitimate
return resp.json().get("results", [])
```

**Exceptions to catch:**
- `httpx.TimeoutError` → NetworkError
- `asyncio.TimeoutError` → NetworkError
- `ConnectionError` → NetworkError
- `json.JSONDecodeError` → InvalidResponseError

---

## Q4: Partial Results (Backward Compatibility)

### Question
- What's the safest way to preserve successful business records?
- How to maintain backward compatibility?

### Answer: ADD OPTIONAL FIELD, NO BREAKING CHANGES

**Current behavior (safe already):**
If 1 place_details fails, business still returned with fallback values:
```python
businesses.append({
    "place_id": r.get("place_id"),
    "business_name": details.get("name") or r.get("name"),  # Fallback
    "phone": details.get("formatted_phone_number"),  # None if details empty
    "website": details.get("website"),  # None if failed
    "rating": details.get("rating") or r.get("rating"),  # Fallback
    # ...
})
```

**Problem:** User doesn't know why some fields are None.

**Solution: Backward-Compatible Enhancement**

**Current schema:**
```python
class SearchResponse(BaseModel):
    count: int
    results: List[Business]
```

**Enhanced schema (backward compatible):**
```python
class PartialFailure(BaseModel):
    failed_count: int
    failed_place_ids: List[str]
    reason: str  # "timeout", "rate_limit", etc

class SearchResponse(BaseModel):
    count: int
    results: List[Business]
    partial_failures: Optional[PartialFailure] = None  # Only if failures
```

**Why backward compatible:**
- New field is optional (defaults to None)
- Old frontend ignores new field (works unchanged)
- New frontend can enhance to show `partial_failures` if present
- No schema breaking changes to Business class

**Frontend handling (graceful enhancement):**
```typescript
if (data.partial_failures) {
    console.log(`Warning: ${data.partial_failures.failed_count} businesses failed`);
} else {
    console.log("All businesses loaded successfully");
}
// Either way, render data.results as before
```

---

## Q5: Benchmark Design

### Question
- Propose repeatable mocked benchmark
- Concurrency limits 1, 2, 5, 10
- Measurements and repetitions?

### Answer: 3-5 RUNS PER CONFIG, MOCK WITH CONTROLLED LATENCY

**Mocked Scenario: "plumber in Cape Town"**

**Expected Results (with mocked Google API):**

| Semaphore | Phase | Expected Time | Total |
|---|---|---|---|
| 1 | Text search (4 serial) | 2000ms | ~28s |
| | Place details (40 serial) | 16000ms | |
| | Email (10s timeout) | 10000ms | |
| **10** | **Text search (4 parallel)** | **500ms** | **~12s** |
| | **Place details (4 × 10)** | **1600ms** | |
| | **Email (10s timeout)** | **10000ms** | |

**Measurements to Record:**
```python
class BenchmarkResult:
    test_id: str  # "sem1_fast", "sem10_realistic", etc
    semaphore_size: int
    
    # Timing
    total_duration_ms: float
    text_search_ms: float
    place_details_ms: float
    email_scraping_ms: float
    
    # Concurrency
    peak_concurrent_requests: int
    
    # Success/Failure
    total_requests: int
    successful_requests: int
    failed_requests: int (by type)
    rate_limit_errors: int
    timeout_errors: int
    
    # Results
    businesses_returned: int
    partial_failures: int
```

**Number of Repetitions:**
- Minimum: 3 runs per config
- Recommended: 5 runs per config
- Too many: 10+ (diminishing returns, slow CI)
- Acceptable variance: ±10% between runs
- If variance > 20%: Check for background processes or random delays

**Test Configurations:**
```
1. Fast latency (100ms text, 50ms details)
   - Goal: Understand baseline behavior
   
2. Realistic latency (500ms text, 400ms details)
   - Goal: Real-world performance
   
3. Slow latency (1000ms text, 1000ms details)
   - Goal: How semaphore helps with slow API
   
4. With 20% failure rate
   - Goal: Error handling performance
```

**Commands:**
```bash
# Run mocked benchmarks with 5 repetitions each
pytest backend/tests/test_benchmark_mocked.py -v

# Generate results table
pytest backend/tests/test_benchmark_mocked.py -v --tb=no --quiet
```

---

## Q6: Recommended Implementation Scope

### Question
- Smallest coherent set of changes?
- Exact files and tests?
- Measurable acceptance criteria?
- Separate main task from optional future work?

### Answer: PHASE 1A (11 HOURS) + OPTIONAL 1B (4-6 HOURS)

---

## PHASE 1A: ESSENTIAL (11 hours)

### 1. Add Semaphore to Place-Details

**File:** `backend/services/google_places.py` lines 114-123  
**Change:** Wrap detail requests with bounded concurrency  
**Effort:** 2 hours (1h code, 1h testing)

**Before:**
```python
async def search_businesses(...):
    # ...
    async with httpx.AsyncClient(...) as client:
        detail_tasks = [
            place_details(client, r["place_id"]) for r in text_results
        ]
        all_details = await asyncio.gather(*detail_tasks)  # 40 at once!
```

**After:**
```python
async def search_businesses(...):
    # Create semaphore for this search
    semaphore = asyncio.Semaphore(10)
    
    async def _get_details_bounded(place_id):
        async with semaphore:
            return await place_details(client, place_id)
    
    async with httpx.AsyncClient(...) as client:
        detail_tasks = [
            _get_details_bounded(r["place_id"]) for r in text_results
        ]
        all_details = await asyncio.gather(*detail_tasks)  # Max 10 at once
```

---

### 2. Classify Errors (Don't Swallow)

**Files:**
- `backend/services/google_places.py` lines 40-45 and 83-86
- `backend/routers/search.py` lines 25-35

**Effort:** 2 hours (1h code, 1h testing)

**Changes:**
1. Define error classes at top of `google_places.py`
2. Update `_single_text_search()` to raise exceptions
3. Update `place_details()` to raise exceptions
4. Update router to catch exceptions and map to HTTP status

---

### 3. Update Response Schema

**File:** `backend/schemas.py`  
**Effort:** 1 hour  
**Changes:** Add optional `error` and `partial_failures` fields (backward compatible)

---

### 4. Update Frontend Error Handling

**File:** `src/pages/Dashboard.tsx` lines 322-370  
**Effort:** 1.5 hours (1h code, 0.5h testing)  
**Changes:** Distinguish 429 from 500 from timeout in error messages

---

### 5. Add Error Classification Tests

**File:** `backend/tests/test_error_classification.py` (NEW)  
**Effort:** 2.5 hours (1.5h code, 1h integration)  
**Tests:**
- Verify 429 → HTTP 429
- Verify 500 → HTTP 502
- Verify zero results → HTTP 200 with count=0
- Verify timeout → HTTP 503

---

## PHASE 1A DELIVERABLES (11 hours)

✅ Semaphore bounds place_details to N simultaneous (default 10)  
✅ 429 rate limits return HTTP 429 (not 200 with empty results)  
✅ 500 server errors return HTTP 502 (not 200)  
✅ Network timeouts return HTTP 503 (not 200)  
✅ Zero genuine results still return HTTP 200 with count=0  
✅ Single-user latency unchanged (semaphore not bottleneck)  
✅ All error handling tests passing  

---

## PHASE 1B: OPTIONAL (4-6 hours)

### Create Mocked Benchmark Framework

**File:** `backend/tests/test_benchmark_mocked.py` (NEW)  
**Effort:** 3 hours (code), 2 hours (run/analyze)  
**Purpose:** Establish baseline performance, prove semaphore doesn't hurt latency

**Deliverables:**
- Mocked Google Places API
- Benchmark tests for semaphore sizes 1, 5, 10
- Performance metrics recorded (latency, concurrency, success/fail)
- Verification that semaphore=10 at ~12-15s for single user (mocked)

---

## WHAT TO DEFER (Future Phases)

| Feature | Why Defer | Effort | Trigger |
|---------|-----------|--------|---------|
| **Retry logic** | Only needed if 429s persist | 4-6h | Monitor error rates post-deploy |
| **Global rate limiter** | Per-search semaphore solves immediate problem | 6-8h | Multi-user concurrency testing |
| **Email optimization** | Already has timeout protection | 2-4h | If email data becomes critical |

---

## FILES TO MODIFY (EXACT LIST)

**Must Change (5 files):**
1. `backend/services/google_places.py` — Semaphore + error classification
2. `backend/routers/search.py` — Error handling + HTTP status codes
3. `backend/schemas.py` — Add optional error fields
4. `src/pages/Dashboard.tsx` — Error message distinction
5. `backend/tests/test_error_classification.py` — NEW test file

**Optional (1 file):**
6. `backend/tests/test_benchmark_mocked.py` — NEW benchmark file (Phase 1B only)

---

## MEASURABLE ACCEPTANCE CRITERIA (PHASE 1A)

**Must verify before marking complete:**

```
Test 1: Rate limit error
  GET /search?industry=X&location=Y (mocked 429 response)
  Expected: HTTP 429, error code "rate_limited"
  Current: HTTP 200, empty results
  Status: 🔴 MUST FIX

Test 2: Server error
  GET /search?industry=X&location=Y (mocked 500 response)
  Expected: HTTP 502, error code "api_error"
  Current: HTTP 200, empty results
  Status: 🔴 MUST FIX

Test 3: Zero results
  GET /search?industry=X&location=Y (mocked 200 with empty results)
  Expected: HTTP 200, count=0, status="success"
  Current: HTTP 200, count=0
  Status: ✅ CORRECT (unchanged)

Test 4: Latency
  Time GET /search with mocked API (0ms latency)
  Expected: Semaphore adds <5% overhead
  Current: TBD (baseline not measured)
  Status: 📊 MEASURE

Test 5: Error tests passing
  pytest backend/tests/test_error_classification.py -v
  Expected: All pass
  Status: ✅ TARGET
```

---

## RISK ASSESSMENT

| Risk | Mitigation |
|------|-----------|
| **Semaphore not shared across requests** | Design is per-search, not global (correct for Vercel) |
| **Frontend expects old response format** | Add optional fields only (backward compatible) |
| **HTTP status changes break existing code** | Update frontend error handler in same PR |
| **Performance regression** | Benchmark Phase 1B proves no regression |
| **Partial failure bugs** | Comprehensive error handling tests cover scenarios |

---

## NEXT STEPS

1. ✅ Read this document (you're done)
2. ✅ Confirm Phase 1A scope and effort (11 hours)
3. ⏭️ Begin Phase 1A implementation using `PHASE1_QUICK_REFERENCE.md`
4. ⏭️ Optional: Run Phase 1B benchmarks after Phase 1A deployed to staging

---

## Document Navigation

📍 **You are here:** Quick answers to all 6 questions

**Related documents:**
- `ARCHITECTURE_QUESTIONS_ANALYSIS.md` — Detailed evidence and analysis
- `ARCHITECTURE_QUESTIONS_SUMMARY.md` — Executive summary
- `PHASE1_QUICK_REFERENCE.md` — Copy-paste ready code
- `IMPLEMENTATION_CHECKLIST_VERIFIED.md` — Full implementation plan

---

**All questions answered. Architecture clarified. Ready to code.**

**Phase 1A: 11 hours | Phase 1B (optional): 4-6 hours**
