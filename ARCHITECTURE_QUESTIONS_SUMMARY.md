# Architecture Questions - Executive Summary

**Analysis of 6 critical engineering questions**  
**Evidence-based recommendations with Vercel deployment context**

---

## Key Discoveries

### 1. Vercel Serverless Changes Everything

**Discovery:** This runs on Vercel, not traditional server.

```json
// vercel.json
"maxDuration": 60  // 60 seconds per request
```

**Implication:** Each request is a NEW process with a NEW event loop.

**Wrong approach (doesn't work on Vercel):**
```python
class GooglePlacesService:
    semaphore = asyncio.Semaphore(10)  # Global singleton
```
Problem: Semaphore isn't shared across function invocations.

**Right approach (Vercel-compatible):**
```python
async def search_businesses(...):
    semaphore = asyncio.Semaphore(10)  # Created per-search
    # Use semaphore for this search only
```

**Result:** Semaphore must be local to each search, not global.

### 2. Concurrency vs Rate Limiting Are Different

**Current problem:** 40 concurrent requests = huge burst spike

```
Burst analysis:
- 40 requests fire simultaneously
- All complete in ~400ms
- Google sees: ~100 req/sec spike
- Google's response: 429 rate limit
```

**Semaphore (what we're doing):** Limits simultaneous to N (e.g., 10)
- Still a burst: 10 req in 400ms = 25 req/sec spike
- Better, but may still trigger 429 if Google's limit is <25

**Backoff (what we might need later):** Add delay between batches
- Spreads requests over time
- Doesn't fire until we see 429

**Recommendation:** Start with semaphore. Add backoff if still seeing 429s.

### 3. Current Error Handling Swallows ALL Information

**Problem code:**
```python
try:
    resp = await client.get(...)
except Exception:
    return []  # Lost: Was it 429? 500? Timeout? Network down?
```

**Result:**
- 429 rate limit → returns `[]` → looks like "no results found"
- 500 server error → returns `[]` → looks like "no results found"
- Network timeout → returns `[]` → looks like "no results found"
- Genuine zero results → returns `[]` → correct behavior

**Three errors + one correct outcome all look identical to user.**

**Solution:** Raise specific exceptions:
```python
if resp.status_code == 429:
    raise RateLimitError(...)
elif resp.status_code >= 500:
    raise APIServerError(...)
# Only return [] for genuine 200 OK with empty results
```

### 4. Partial Results Can Be Backward Compatible

**Current:** If 1 place_details fails, business returned with many `None` fields. User doesn't know why.

**Option A: Add optional field (recommended)**
```python
class SearchResponse(BaseModel):
    count: int
    results: List[Business]
    partial_failures: Optional[PartialFailure] = None  # Only if failures occurred

# Frontend can read it IF present, else continue as before
```

**Benefit:** Zero breaking changes. Old clients ignore new field. New clients enhance.

### 5. Benchmark Design (Mocked)

**Scenario: Search "plumber in Cape Town"**

**Semaphore=1 (sequential):**
- Text search: 4 × 500ms = ~2 sec
- Place details: 40 × 400ms = ~16 sec
- Email scraping: limited to 10s (global timeout)
- **Total: ~26-28 seconds** (very slow)

**Semaphore=10 (batched):**
- Text search: 4 parallel = ~500ms
- Place details: 4 batches of 10 = ~1.6 sec
- Email scraping: limited to 10s
- **Total: ~12 seconds** (much better)

**Key insight:** Even semaphore=10 is 10x faster than semaphore=1.

### 6. Implementation Scope (Must Start Small)

**Phase 1A: 11 hours (ESSENTIAL)**
- Add semaphore to place_details
- Classify errors (don't swallow)
- Update router error handling
- Update frontend to show error types
- Add error handling tests

**Deliverable:** 429 rate limits return HTTP 429 (not 200)

**Phase 1B: 4-6 hours (OPTIONAL)**
- Build mocked benchmark framework
- Establish baseline performance
- Prove semaphore doesn't hurt latency

**Defer to Phase 2:**
- Retry logic with exponential backoff
- Global rate limiter (cross-search coordination)
- Email scraping optimization

---

## Refined Implementation Plan

### Must Change (Phase 1A)

| File | Change | Why |
|------|--------|-----|
| `google_places.py` lines 114-123 | Add semaphore, raise exceptions | Current code doesn't bound concurrency, swallows errors |
| `search.py` lines 25-35 | Catch exceptions, return error codes | Route needs to map exceptions to HTTP status |
| `Dashboard.tsx` lines 322-370 | Distinguish error types in UI | Users need to understand what failed |
| `schemas.py` | Add optional error field | Signal partial failures (backward compatible) |
| Test file (NEW) | Error handling tests | Verify 429→HTTP 429, 500→HTTP 502, etc |

### Must NOT Change (Backward Compatible)

- ✅ Response is still `SearchResponse(count, results)`
- ✅ Business fields are still optional (all null handling unchanged)
- ✅ Empty results still return HTTP 200 (correct behavior)
- ✅ Frontend code mostly unchanged (just better error messages)

### Must Understand (Vercel Context)

- Each request = new process = new semaphore
- Semaphore is per-search, NOT per-application
- 60-second timeout means search must complete or fail
- Multiple concurrent searches don't interfere (each has own semaphore)

---

## Remaining Uncertainties

**Must verify externally (Google Cloud Console):**
- Actual QPS limit for Places API
- Actual burst limit
- 429 response behavior
- Current quota usage

**Must verify in staging:**
- Real Google API latency (we mocked 400-500ms, could be different)
- Real email scraping success rate
- Real user concurrency patterns

---

## Go/No-Go Checklist

Before starting Phase 1A, confirm:

- [ ] Understand: Semaphore must be created per-search, not global
- [ ] Understand: 429 rate limit is different from request rate
- [ ] Understand: Current code returns empty collections for ALL errors
- [ ] Understand: Optional response fields are backward compatible
- [ ] Agree: Phase 1A is 11 hours, not 30+ hours
- [ ] Agree: Defer retry logic and global rate limiter to Phase 2

**If all checked:** Ready to implement Phase 1A

---

## Document Navigation

📍 **You are here:** Executive summary of architectural analysis

**Next:**
1. Read `ARCHITECTURE_QUESTIONS_ANALYSIS.md` (detailed Q&A)
2. Read `PHASE1_QUICK_REFERENCE.md` (code snippets)
3. Begin Phase 1A implementation

---

**Analysis complete. Architecture clarified. Ready for implementation.**
