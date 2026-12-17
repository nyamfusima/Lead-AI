# AutoReach Implementation Checklist - VERIFIED & CORRECTED

**Based on second-pass code verification**
**Status: Ready for safe implementation**

---

## Overview

| Item | Previous Estimate | Verified Estimate | Change |
|------|---|---|---|
| Total scope | 59 hours | 30-40 hours | -32% |
| Number of files to modify | 8 | 5-7 | — |
| Breaking changes | 2 | 1 | Reduced |
| Test effort | 15 hours | 8-10 hours | Reduced |

---

## PHASE 1: Critical Reliability Fixes (10-12 hours)

### 1.1 Add Bounded Concurrency to Place Details Requests

**File:** `backend/services/google_places.py`

**Current code (LINES 114-123):**
```python
# Fetch details for all places concurrently (UNBOUNDED)
details_tasks = [
    client.get(
        "https://maps.googleapis.com/maps/api/place/details/json",
        params={...}
    )
    for place_id in place_ids
]
responses = await asyncio.gather(*details_tasks, return_exceptions=True)
```

**Problem:**
- All 40 place_details requests fire simultaneously
- At 2+ concurrent users: 80+ simultaneous requests
- Likely triggers Google's 429 rate limit
- 429 errors become empty results (error swallowing)

**Changes Required:**
1. Add `asyncio.Semaphore(10)` at module init (or configurable)
2. Wrap each detail request in semaphore acquire/release
3. Update to use semaphore-bounded gathering

**Expected code:**
```python
import asyncio
from typing import Optional

class GooglePlacesService:
    def __init__(self, semaphore_limit: int = 10):
        self.semaphore = asyncio.Semaphore(semaphore_limit)
    
    async def _get_place_details_bounded(self, client, params):
        """Fetch place details with semaphore bound."""
        async with self.semaphore:
            return await client.get(
                "https://maps.googleapis.com/maps/api/place/details/json",
                params=params
            )
    
    async def place_details(self, place_ids: List[str]) -> Dict[str, Dict]:
        """Get details for all places with bounded concurrency."""
        details_tasks = [
            self._get_place_details_bounded(client, params)
            for place_id in place_ids
        ]
        responses = await asyncio.gather(*details_tasks, return_exceptions=True)
        # ... rest of method
```

**Effort:** 3-4 hours (1h code, 1h testing, 1-2h tuning)

**Verification:** Confirm semaphore allows only N concurrent tasks simultaneously

---

### 1.2 Implement Error Classification & Propagation

**Files:** `backend/services/google_places.py`, `backend/routers/search.py`

**Current behavior (LINES 40-45, 83-86):**
```python
# _single_text_search catches all errors and returns []
try:
    response = await client.get(...)
except Exception:
    return []  # ← Error swallowing

# place_details catches all errors and returns {}
try:
    result = response.json()
except Exception:
    return {}  # ← Error swallowing
```

**Problem:**
- HTTP 429 (rate limited) returns empty list = looks like zero results
- HTTP 500 (server error) returns empty list = looks like zero results
- Network timeout returns empty list = looks like zero results
- **User cannot distinguish between:**
  - "No businesses found"
  - "API was rate limited"
  - "API server error"
  - "Network timeout"

**Changes Required:**

1. **Define error classes** (new file or in google_places.py):
```python
class SearchError(Exception):
    """Base error for search operations."""
    pass

class RateLimitError(SearchError):
    """Google API rate limit hit (429)."""
    pass

class APIError(SearchError):
    """Google API server error (5xx)."""
    pass

class NetworkError(SearchError):
    """Network timeout or connection error."""
    pass

class NoResultsError(SearchError):
    """Genuine zero-result response."""
    pass
```

2. **Update _single_text_search** to classify errors:
```python
async def _single_text_search(self, query: str, location: str) -> List[Dict]:
    """Search for places, classify errors explicitly."""
    try:
        response = await self.client.get(...)
        
        if response.status_code == 429:
            raise RateLimitError(f"Rate limited by Google Places API")
        elif response.status_code >= 500:
            raise APIError(f"Google API error: {response.status_code}")
        elif response.status_code != 200:
            raise APIError(f"Google API returned {response.status_code}")
        
        data = response.json()
        return data.get("results", [])
    
    except (asyncio.TimeoutError, TimeoutError) as e:
        raise NetworkError(f"Request timeout: {e}")
    except Exception as e:
        raise NetworkError(f"Network error: {e}")
```

3. **Update search() route** to handle errors:
```python
# backend/routers/search.py

async def search(industry: str, location: str):
    """Search for businesses."""
    try:
        results = await google_places.search_businesses(industry, location)
        return {
            "status": "success",
            "count": len(results),
            "results": results,
        }
    except RateLimitError as e:
        return JSONResponse(
            status_code=429,
            content={"error": "rate_limited", "message": str(e)}
        )
    except APIError as e:
        return JSONResponse(
            status_code=502,
            content={"error": "api_error", "message": str(e)}
        )
    except NetworkError as e:
        return JSONResponse(
            status_code=503,
            content={"error": "network_error", "message": str(e)}
        )
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"error": "internal_error", "message": str(e)}
        )
```

**Effort:** 4-6 hours (2h code, 2h testing, 1-2h frontend integration)

**Verification:** Confirm 429 returns HTTP 429 (not 200), 500 returns HTTP 502 (not 200)

---

### 1.3 Update Response Schemas

**File:** `backend/schemas.py`

**Current schema:**
```python
class SearchResponse(BaseModel):
    count: int
    results: List[Dict]
```

**Problem:** No way to signal errors, partial results, or status

**New schema:**
```python
class SearchError(BaseModel):
    error: str  # error code: "rate_limited", "api_error", "network_error"
    message: str  # human-readable error message
    details: Optional[Dict] = None  # additional error info

class SearchResult(BaseModel):
    place_id: str
    name: str
    # ... other fields

class SearchResponse(BaseModel):
    status: str  # "success", "partial", "empty", "error"
    count: int
    results: List[SearchResult] = []
    error: Optional[SearchError] = None
    partial_failure: Optional[Dict] = None  # {failed_count, reason}
```

**Effort:** 1-2 hours (1h code, 0.5-1h testing)

---

### 1.4 Basic Error Handling Tests

**File:** `backend/tests/test_error_handling.py` (new)

**Test cases:**
```python
@pytest.mark.asyncio
async def test_rate_limit_error_returns_429():
    """Test that 429 from Google Places returns HTTP 429 to client."""
    # Mock Google Places to return 429
    # Call /api/search
    # Assert response.status_code == 429
    # Assert response.json()["error"] == "rate_limited"

@pytest.mark.asyncio
async def test_zero_results_returns_200():
    """Test that genuine zero results returns 200 with count=0."""
    # Mock Google Places to return 200 with empty results
    # Call /api/search
    # Assert response.status_code == 200
    # Assert response.json()["count"] == 0

@pytest.mark.asyncio
async def test_network_timeout_returns_503():
    """Test that timeout returns 503."""
    # Mock Google Places to timeout
    # Call /api/search
    # Assert response.status_code == 503
    # Assert response.json()["error"] == "network_error"

@pytest.mark.asyncio
async def test_partial_place_details_failure():
    """Test that 1 failed place_details doesn't fail entire search."""
    # Mock 39 place_details succeed, 1 times out
    # Assert results includes 39 successful places
    # Assert 1 place has error or empty details
```

**Effort:** 2-3 hours (1.5h code, 1-1.5h integration testing)

---

## PHASE 2: Error Handling & Partial Results (10-15 hours)

### 2.1 Implement Partial Results Support

**File:** `backend/services/google_places.py`

**Current behavior:**
- If any place_details request fails, that place gets `{}` as details
- Empty dict is still included in results

**Desired behavior:**
- Track which requests failed
- Include failure reason with result
- Let frontend decide how to display partial data

**Changes Required:**
```python
async def search_businesses(self, industry: str, location: str, limit: int = 40):
    # ... text search phase ...
    
    # Place details phase with error tracking
    details_tasks = []
    place_id_map = {}  # place_id → index
    
    for idx, place_id in enumerate(all_place_ids[:limit]):
        place_id_map[place_id] = idx
        details_tasks.append(
            self._get_place_details_bounded(client, {"place_id": place_id})
        )
    
    responses = await asyncio.gather(*details_tasks, return_exceptions=True)
    
    results_with_status = []
    failed_count = 0
    
    for idx, response in enumerate(responses):
        place_id = all_place_ids[idx]
        
        if isinstance(response, Exception):
            failed_count += 1
            results_with_status.append({
                "place_id": place_id,
                "status": "detail_failed",
                "error": str(response),
                "details": {}
            })
        elif response.status_code == 429:
            failed_count += 1
            results_with_status.append({
                "place_id": place_id,
                "status": "rate_limited",
                "details": {}
            })
        # ... etc
    
    # Email scraping phase with same error tracking
    # ...
    
    return {
        "results": results_with_status,
        "summary": {
            "total_requested": limit,
            "total_returned": len(results_with_status),
            "failed_details": failed_count,
        }
    }
```

**Effort:** 3-4 hours (2h code, 1-2h testing)

---

### 2.2 Implement Retry Logic

**File:** `backend/services/google_places.py`

**Strategy:**
- Retryable errors: 429 (rate limit), 503 (service unavailable), timeout
- Non-retryable: 404, 403, 400, invalid API key

**Implementation:**
```python
async def _request_with_retry(self, client, url: str, params: Dict, max_retries: int = 2):
    """Make request with exponential backoff retry."""
    for attempt in range(max_retries + 1):
        try:
            response = await client.get(url, params=params)
            
            if response.status_code in [429, 503]:
                if attempt < max_retries:
                    # Exponential backoff: 1s, 2s, 4s
                    wait_time = 2 ** attempt
                    await asyncio.sleep(wait_time)
                    continue
                else:
                    raise RateLimitError("Rate limit exceeded after retries")
            
            return response
        
        except (asyncio.TimeoutError, TimeoutError) as e:
            if attempt < max_retries:
                await asyncio.sleep(2 ** attempt)
                continue
            raise NetworkError("Timeout after retries")
    
    return None
```

**Effort:** 3-4 hours (2h code, 1-2h testing)

---

### 2.3 Integration Tests

**File:** `backend/tests/test_integration_search.py` (new)

**Test scenarios:**
- Complete search with all phases succeeding
- Text search succeeds, place_details partially fails
- Email scraping times out for 50% of sites
- Rate limit on 2nd text search query
- Network timeout on 3rd query variant

**Effort:** 3-4 hours (2h code, 1-2h testing)

---

### 2.4 Frontend Error Handling Update

**File:** `src/pages/Dashboard.tsx`

**Current behavior (LINES 325-365):**
```typescript
const handleSearch = async (industry: string, location: string) => {
    const res = await fetch(`/api/search?industry=${industry}&location=${location}`);
    if (!res.ok) {
        toast.error("Search failed");
        return;
    }
    const data = await res.json();
    setSearchResults(data.results || []);
};
```

**Problem:** All errors show same message

**Changes:**
```typescript
const handleSearch = async (industry: string, location: string) => {
    const res = await fetch(`/api/search?industry=${industry}&location=${location}`);
    
    const data = await res.json();
    
    if (!res.ok) {
        switch (data.error) {
            case "rate_limited":
                toast.error("API rate limited. Please wait a moment and try again.");
                break;
            case "api_error":
                toast.error("Google API error. Try again in a moment.");
                break;
            case "network_error":
                toast.error("Network connection error. Please check your internet.");
                break;
            default:
                toast.error(`Search failed: ${data.message || "Unknown error"}`);
        }
        return;
    }
    
    // Handle partial success
    if (data.status === "partial") {
        toast.warning(
            `Found ${data.count} businesses (${data.partial_failure.failed_count} failed to load details)`
        );
    }
    
    setSearchResults(data.results || []);
};
```

**Add Retry Component:**
```typescript
// Add "Retry Failed" button when partial failure detected
{data.status === "partial" && (
    <button onClick={() => retryFailedPlaces(data.partial_failure.place_ids)}>
        Retry {data.partial_failure.failed_count} failed places
    </button>
)}
```

**Effort:** 2-3 hours (1.5h code, 1-1.5h testing)

---

## PHASE 3: Performance Verification & Tuning (8-10 hours)

### 3.1 Benchmarking Framework Setup

**File:** `backend/tests/test_benchmark_search.py` (new)

**Purpose:** Establish baseline performance metrics

**Key benchmarks to run:**
1. Baseline with 0ms mocked latency
2. Typical latency (500ms text, 400ms details)
3. Slow latency (2000ms text, 2000ms details)
4. Rate limit behavior (429 on 41st request)
5. Email scraping timeout behavior

**Commands:**
```bash
# Run all benchmarks with profiling
pytest backend/tests/test_benchmark_search.py -v -s --benchmark-only

# Run specific benchmark
pytest backend/tests/test_benchmark_search.py::test_benchmark_typical_latency -v
```

**Effort:** 2-3 hours (1.5h code, 1-1.5h running/analyzing)

---

### 3.2 Performance Measurements Before/After

**Measurement approach:**

```python
# BEFORE changes (current code)
# - Unbounded place_details (40 concurrent)
# - Error swallowing
# - Time this with mock latencies

# AFTER Phase 1 (add semaphore, error classification)
# - Semaphore size 10
# - Proper error propagation
# - Time this with same mocks

# Results should show:
# - Similar speed for single user (semaphore not bottleneck yet)
# - Much better scaling for 2+ concurrent users
```

**Effort:** 2-3 hours (running benchmarks, analyzing results)

---

### 3.3 E2E Tests

**File:** `backend/tests/test_e2e_search.py` (new)

**Purpose:** Test complete flow with real database if applicable

**Effort:** 2-3 hours (1.5h code, 1-1.5h integration)

---

### 3.4 Tune Semaphore Size

**Current assumption:** Semaphore size = 10

**Actual tuning approach:**

```bash
# Test with different semaphore sizes
for size in 5 10 15 20; do
    SEMAPHORE_SIZE=$size pytest backend/tests/test_benchmark_search.py::test_benchmark_concurrent_users -v
done

# Compare latency for 1, 2, 3 concurrent users at each size
# Pick size that balances:
# - Single user latency (want <1s additional overhead)
# - 2-user concurrency (want both to complete in reasonable time)
# - 3-user concurrency (avoid 429 rate limits)
```

**Likely optimal:** 8-15 (depends on Google's rate limit)

**Effort:** 1-2 hours (running tests, analysis)

---

## PHASE 4: Post-Implementation Verification (2-3 hours)

### 4.1 Checklist Before Deployment

- [ ] All PHASE 1 tests passing (error handling, 429 returns 429)
- [ ] All PHASE 2 tests passing (partial results, retry logic)
- [ ] Benchmarks show no regression for single-user latency
- [ ] Benchmarks show improvement for 2+ concurrent users
- [ ] No new errors introduced
- [ ] Frontend error UI tested against all error types
- [ ] API response schema documented and versioned
- [ ] Database migrations (if any) tested

### 4.2 Staging Environment Validation

- [ ] Deploy to staging
- [ ] Run against real (non-prod) Google API key
- [ ] Test with actual website scraping (sample 10 sites)
- [ ] Monitor error rates for 1 week
- [ ] No increase in 429 rate limit errors vs baseline

### 4.3 Production Rollout Plan

**Strategy:** Gradual rollout with monitoring

```
Week 1: Deploy to 5% of users, monitor error rate
Week 2: Deploy to 25% of users, verify no increase in complaints
Week 3: Deploy to 100% of users

If error rate increases: Revert semaphore and investigate
```

---

## Summary: Total Effort & Timeline

| Phase | Duration | Dev Days | Focus |
|-------|----------|----------|-------|
| Phase 1 | 10-12h | 1.5-2 | Reliability fixes |
| Phase 2 | 10-15h | 1.5-2 | Error handling & retry |
| Phase 3 | 8-10h | 1-1.5 | Benchmarking & tuning |
| Phase 4 | 2-3h | 0.5 | Validation & rollout |
| **Total** | **30-40h** | **4-6 days** | — |

**Compared to previous estimate:** 59 hours → 30-40 hours (-32%)

---

## Key Success Criteria

After implementation:

1. ✅ **429 errors are distinguishable from zero results**
   - Verify: HTTP 429 response with error code, not HTTP 200

2. ✅ **Scaling to 2+ concurrent users doesn't cause cascading failures**
   - Verify: Benchmark shows <50% latency increase for 2 users vs 1 user

3. ✅ **Email scraping timeout works as designed**
   - Verify: Per-site 5s, global 10s, no silent data loss

4. ✅ **Partial results don't silently fail**
   - Verify: Frontend shows which places failed to load details

5. ✅ **Error messages are user-friendly**
   - Verify: User can understand difference between:
     - "No businesses found in this area"
     - "API was temporarily rate limited, try again in a moment"
     - "Network connection failed"

---

**End of Implementation Checklist**

**Next step:** Begin PHASE 1 with semaphore implementation
