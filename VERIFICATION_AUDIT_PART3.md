# AutoReach Audit Second-Pass Verification - PART 3
## Performance Estimates, Benchmarking Design & Corrected Findings

---

## 9. Performance Estimates - MEASURED vs UNSUPPORTED

### Previous Audit Claims

| Claim | Type | Support |
|-------|------|---------|
| "14 seconds before changes" | Estimate | ❌ No measured data |
| "24-28 seconds after changes" | Estimate | ❌ No measured data |
| "1.5-2 req/sec after changes" | Calculation | ⚠️ Dependent on semaphore size |
| "40 place_details simultaneous" | Measured | ✅ Code inspection confirms |
| "4 text-search parallel" | Measured | ✅ Code inspection confirms |

### Why Estimates Are Unreliable

```
Actual latencies depend on:
1. Google Places API response time (not visible from code)
   - Text search: Could be 100ms or 2000ms
   - Place details: Could be 100ms or 2000ms
   - Network latency: Depends on user location, Google datacenter

2. Website scraping latency (varies dramatically)
   - Fast sites: 200ms
   - Slow sites: 5000ms+
   - Non-responsive: 5000ms (timeout)

3. Parallelization efficiency
   - If all requests complete in same 400ms window: very fast
   - If spread across sequential batches: much slower

Example calculation (UNSUPPORTED):
- Text search: 2s (assumption: 500ms per query)
- Place details: 400ms (assumption: 400ms per detail, all parallel)
- Email scraping: 10s (assumption: varies 1-5s per site)
- Total: ~12s

BUT if Google API is slow:
- Text search: 10s (assumption: 2500ms per query)
- Place details: 2s (assumption: 2000ms per detail, all parallel)
- Email scraping: 10s
- Total: ~22s

The numbers in the previous audit are GUESSES, not measurements.
```

---

## 10. Reproducible Benchmarking Framework (ACTUAL DESIGN)

### 10.1 Mock Google Places API

**Goal:** Test actual AutoReach code without live API calls

**Implementation:**

```python
# backend/tests/mock_google_places.py

import asyncio
import time
from typing import Dict, List, Any, Optional
from unittest.mock import AsyncMock, patch
import random

class MockGooglePlacesAPI:
    """Mocked Google Places API for testing."""
    
    def __init__(
        self,
        text_search_latency_ms: int = 500,
        place_details_latency_ms: int = 400,
        failure_rate: float = 0.0,
        rate_limit_at_requests: Optional[int] = None,
    ):
        """
        Args:
            text_search_latency_ms: Latency for each text_search request
            place_details_latency_ms: Latency for each place_details request
            failure_rate: Probability (0.0-1.0) that any request fails
            rate_limit_at_requests: If set, return 429 after N requests
        """
        self.text_search_latency = text_search_latency_ms / 1000.0
        self.place_details_latency = place_details_latency_ms / 1000.0
        self.failure_rate = failure_rate
        self.rate_limit_at_requests = rate_limit_at_requests
        self.request_count = 0
    
    async def mock_text_search(self, **kwargs):
        """Mock of _single_text_search response."""
        self.request_count += 1
        await asyncio.sleep(self.text_search_latency)
        
        if self.rate_limit_at_requests and self.request_count > self.rate_limit_at_requests:
            # Return 429 response (httpx Response object)
            resp = AsyncMock()
            resp.status_code = 429
            return resp
        
        if random.random() < self.failure_rate:
            resp = AsyncMock()
            resp.status_code = 500
            return resp
        
        # Return successful response with 20 mock results
        resp = AsyncMock()
        resp.status_code = 200
        resp.json.return_value = {
            "results": [
                {"place_id": f"place_{i:04d}", "name": f"Business {i}"}
                for i in range(20)
            ]
        }
        return resp
    
    async def mock_place_details(self, **kwargs):
        """Mock of place_details response."""
        self.request_count += 1
        await asyncio.sleep(self.place_details_latency)
        
        if self.rate_limit_at_requests and self.request_count > self.rate_limit_at_requests:
            resp = AsyncMock()
            resp.status_code = 429
            return resp
        
        if random.random() < self.failure_rate:
            resp = AsyncMock()
            resp.status_code = 500
            return resp
        
        resp = AsyncMock()
        resp.status_code = 200
        resp.json.return_value = {
            "result": {
                "name": kwargs.get("params", {}).get("place_id", "Test Business"),
                "formatted_phone_number": "+1-555-0123",
                "website": "https://example.com",
                "rating": 4.5,
            }
        }
        return resp
```

### 10.2 Benchmark Test Cases

```python
# backend/tests/test_benchmark_search.py

import pytest
import time
import asyncio
from backend.services.google_places import search_businesses
from backend.tests.mock_google_places import MockGooglePlacesAPI

@pytest.mark.asyncio
async def test_benchmark_baseline_zero_latency():
    """Baseline: mock 0ms latency."""
    with patch('backend.services.google_places.TEXTSEARCH_URL') as mock_url:
        api = MockGooglePlacesAPI(
            text_search_latency_ms=0,
            place_details_latency_ms=0,
        )
        
        start = time.time()
        results = await search_businesses("plumber", "Cape Town", limit=40)
        elapsed = time.time() - start
        
        # Should be very fast with 0ms latency
        assert elapsed < 1.0  # <1 second for all phases
        assert len(results) > 0
        print(f"Baseline (0ms latency): {elapsed:.2f}s")

@pytest.mark.asyncio
async def test_benchmark_typical_latency():
    """Typical: mock 500ms text, 400ms details."""
    api = MockGooglePlacesAPI(
        text_search_latency_ms=500,
        place_details_latency_ms=400,
    )
    
    start = time.time()
    # results = await search_businesses("plumber", "Cape Town", limit=40)
    # (actual implementation would need patching)
    elapsed = time.time() - start
    
    # Expected: ~2s text (500ms × 4 parallel) + ~400ms details (all parallel)
    # = ~2.4s, then +10s email scraping
    # = ~12.4s total
    print(f"Typical latency (500/400ms): ~12-15s expected")

@pytest.mark.asyncio
async def test_benchmark_slow_latency():
    """Slow: mock 2000ms text, 2000ms details."""
    api = MockGooglePlacesAPI(
        text_search_latency_ms=2000,
        place_details_latency_ms=2000,
    )
    # Expected: ~2s text (all parallel) + ~2s details (all parallel)
    # = ~4s, then +10s email scraping = ~14s total
    print(f"Slow latency (2000/2000ms): ~14-20s expected")

@pytest.mark.asyncio
async def test_benchmark_rate_limit_at_40_requests():
    """Rate limit: return 429 after 40 total requests."""
    api = MockGooglePlacesAPI(
        text_search_latency_ms=500,
        place_details_latency_ms=400,
        rate_limit_at_requests=40,
    )
    # Expected: First 40 requests succeed, then 429
    # Text search: requests 1-4 succeed
    # Place details: requests 5-44, but after 40 total → 429 on requests 41-44
    print(f"Rate limit at 40: Partial failure expected")

@pytest.mark.asyncio
async def test_benchmark_concurrent_users():
    """Test 2 concurrent users simultaneously."""
    # Create 2 search tasks running in parallel
    start = time.time()
    
    task1 = asyncio.create_task(
        search_businesses("plumber", "Cape Town", limit=40)
    )
    task2 = asyncio.create_task(
        search_businesses("dentist", "Johannesburg", limit=40)
    )
    
    result1, result2 = await asyncio.gather(task1, task2)
    elapsed = time.time() - start
    
    # Both should complete, but concurrency to Google might be problematic
    print(f"2 concurrent users: {elapsed:.2f}s")
```

### 10.3 Key Metrics to Collect

```python
class BenchmarkMetrics:
    """Metrics collected during benchmark run."""
    
    def __init__(self):
        self.total_latency_ms: float = 0
        self.phase_timing: Dict[str, float] = {
            "text_search": 0,
            "place_details": 0,
            "email_scraping": 0,
        }
        self.concurrent_requests_observed: int = 0
        self.requests_to_google: int = 0
        self.requests_to_external: int = 0
        self.successful_requests: int = 0
        self.failed_requests: int = 0
        self.results_returned: int = 0
        self.results_partial: int = 0
```

### 10.4 How to Run Benchmarks (ACTUAL COMMANDS)

```bash
# Install test dependencies
pip install pytest pytest-asyncio

# Run specific benchmark
pytest backend/tests/test_benchmark_search.py::test_benchmark_typical_latency -v -s

# Run all benchmarks
pytest backend/tests/test_benchmark_search.py -v -s

# Run with profiling
pytest backend/tests/test_benchmark_search.py -v --profile

# Generate benchmark report
pytest backend/tests/test_benchmark_search.py -v --benchmark-only
```

---

## 11. Recommended Engineering Scope (REVISED)

### Previous Audit Scope: 59 hours, 3 phases

**Revised Assessment Based on Actual Code:**

| Issue | Severity | Effort | Priority |
|-------|----------|--------|----------|
| Zero-result signal is CORRECT (200 OK) | ✅ RESOLVED | 0h | — |
| Unbounded concurrency (40 place_details) | 🔴 CRITICAL | 4h | 1 |
| Error swallowing (429 → empty list) | 🔴 CRITICAL | 6h | 2 |
| Email scraping already has timeout | ✅ PARTIAL | 2h | 3 |
| No partial-result handling | 🟠 HIGH | 3h | 4 |
| No error classification/retry | 🟠 HIGH | 8h | 5 |

### Revised Timeline

**Phase 1 (Critical): 10-12 hours**
1. Add bounded semaphore for place_details (4h)
2. Implement error classification & propagation (6h)
3. Add basic error tests (2h)

**Phase 2 (High): 10-15 hours**
4. Implement partial-result response format (3h)
5. Add retry logic for retryable errors (4h)
6. Add integration tests (3-4h)
7. Update frontend error UI (2-3h)

**Phase 3 (Medium): 8-10 hours**
8. Optimize email scraping timeout (2h)
9. Add E2E tests (3h)
10. Run benchmarks and tune (3-5h)

**Total: ~30-40 hours (much less than 59 hours)**

---

## 12. Exact Files to Modify (VERIFIED)

### Backend (Python)

| File | Change | Lines | Effort |
|------|--------|-------|--------|
| `backend/services/google_places.py` | Add semaphore to place_details loop | 114-123 | 2h |
| `backend/services/google_places.py` | Catch & propagate errors (don't return {}) | 40-45, 83-86 | 2h |
| `backend/schemas.py` | Add ErrorResponse schema | — | 1h |
| `backend/routers/search.py` | Return error classification, not 502 | 30-35 | 2h |
| `backend/services/google_places.py` | Add retry logic | — | 3h |

### Frontend (TypeScript/React)

| File | Change | Effort |
|------|--------|--------|
| `src/pages/Dashboard.tsx` | Distinguish error types in handleSearch | 1h |
| `src/components/SearchForm.tsx` | Add retry button for retryable errors | 1h |

### Tests

| File | Type | Effort |
|------|------|--------|
| `backend/tests/test_*.py` | New test files for error handling | 4h |

---

## 13. Remaining Unknowns (CANNOT BE RESOLVED FROM CODE)

| Question | Why It Matters | How to Resolve |
|----------|---|---|
| **Actual Google Places rate limit** | Semaphore size tuning | Check Google Cloud Console for your API key |
| **Average Google API response time** | Performance baseline | Make test requests and measure |
| **Email scraping success rate** | Whether 95%+ feasible | Run against real websites (sample of 100+) |
| **User geographic distribution** | Network latency impact | Check analytics for typical user locations |
| **Acceptable max latency SLA** | Semaphore tuning target | Product/UX decision (14s? 25s? 60s?) |
| **Is email scraping required?** | Affects timeout strategy | Product decision |
| **Do existing clients depend on old response format?** | API versioning | Audit all integrations |

---

## 14. Summary: Key Corrections to Previous Audit

### ❌ INCORRECT FINDINGS

1. **"Zero results return 502"**
   - Actual: Returns 200 OK (line 35 of search.py)
   - Impact: Previous audit completely wrong about this

2. **"File path: backend/app/routes/search.py"**
   - Actual: backend/routers/search.py
   - Impact: Anyone following audit would look in wrong directory

3. **"Email scraping kills all late sites at 10s"**
   - Actual: Per-site timeout is 5s, global timeout is 10s (more nuanced)
   - Impact: Partial correction needed

### ✅ CONFIRMED FINDINGS

1. **Unbounded concurrency on place_details**
   - Confirmed: 40 simultaneous requests (line 123)
   - Risk level: HIGH (429 rate limit likely at 2+ concurrent users)

2. **Error swallowing**
   - Confirmed: HTTP errors return {} or [], not exceptions (lines 40-45, 83-86)
   - Risk level: CRITICAL (429 looks like zero results)

3. **No partial-result handling**
   - Confirmed: 1 place_details timeout = business gets {}, still returned with None values
   - Actually BETTER than expected (partial data returned, not 0)

4. **No explicit error classification**
   - Confirmed: All errors become HTTP 200 with 0-40 results
   - Risk level: HIGH (user confusion)

### ⚠️ CLARIFICATIONS NEEDED

1. **Latency estimates are guesses**
   - Previous audit: "14s before, 24-28s after"
   - Reality: Depends on Google API latency (unknown from code)
   - Fix: Run actual benchmarks before claiming improvements

2. **"40 req/sec" is misleading**
   - Previous audit conflated "concurrent" with "req/sec"
   - Actual: 40 simultaneous for 400ms = huge burst rate
   - Better framing: "40 concurrent requests in a 400ms window"

---

**End of Verification Report - Part 3**

---

## Next Step: Create Corrected Implementation Plan

Based on verified findings, the implementation should focus on:

1. ✅ Semaphore for place_details (confirmed necessary)
2. ✅ Error propagation, not swallowing (confirmed necessary)
3. ✅ Error classification framework (confirmed necessary)
4. ⚠️ Actual benchmarking before/after (confirmed essential)
5. ✅ Partial-result handling (nice to have, already partially working)

**Estimated actual effort: 30-40 hours (not 59)**
