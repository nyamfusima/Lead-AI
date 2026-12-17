# AutoReach Performance & Reliability Engineering Audit
## Part 3: Testing Strategy & Implementation Roadmap

---

## 8. Testing & Validation Plan

### 8.1 Existing Test Infrastructure

**Current test setup (from investigation):**

```
Backend:
- Framework: Pytest (Python async)
- Tests directory: backend/tests/
- Current coverage: Basic route testing
- Mocking: Limited (mostly unmocked API calls)

Frontend:
- Framework: Jest + React Testing Library
- Tests directory: frontend/src/__tests__/
- Current coverage: Component rendering only
- E2E: None observed

Gaps:
- No integration tests for search pipeline
- No mocked Google Places tests
- No concurrency/load tests
- No error scenario tests
```

### 8.2 New Test Categories

#### 8.2.1 Unit Tests: Error Classification & Handling

**File:** `backend/tests/test_error_handling.py`

```python
import pytest
from app.services.error_handler import ErrorClassifier, ErrorResponse
from app.services.google_places import GooglePlacesError

class TestErrorClassification:
    """Verify correct HTTP status codes for each error type."""
    
    def test_zero_results_returns_200_with_count_zero(self):
        """Genuine zero-result search should return 200, not 502."""
        result = ErrorResponse(
            status="success",
            count=0,
            results=[],
            errors=[]
        )
        assert result.http_status == 200
        assert result.count == 0
        # Frontend should recognize this is not an error
    
    def test_timeout_error_returns_408_retryable(self):
        """Timeout should return 408 and be marked retryable."""
        err = GooglePlacesError(
            type="TIMEOUT",
            message="Request exceeded 20s",
            original_exception=asyncio.TimeoutError()
        )
        response = ErrorResponse.from_error(err)
        assert response.http_status == 408
        assert response.errors[0]["retryable"] is True
    
    def test_rate_limit_error_returns_429(self):
        """Rate limit should return 429 with Retry-After."""
        err = GooglePlacesError(
            type="RATE_LIMITED",
            message="429 Too Many Requests",
            http_status=429,
            retry_after_sec=60
        )
        response = ErrorResponse.from_error(err)
        assert response.http_status == 429
        assert response.headers["Retry-After"] == "60"
    
    def test_invalid_api_key_returns_502_not_retryable(self):
        """Invalid API key → 502, not retryable."""
        err = GooglePlacesError(
            type="AUTHENTICATION",
            message="Invalid API key",
            http_status=403
        )
        response = ErrorResponse.from_error(err)
        assert response.http_status == 502
        assert response.errors[0]["retryable"] is False
    
    def test_partial_success_returns_206(self):
        """When some leads load but others fail → 206 Partial Content."""
        result = ErrorResponse(
            status="partial_success",
            count=32,
            count_failed=8,
            http_status=206,
            results=[...],  # 32 valid leads
            errors=[...]     # 8 place-detail failures
        )
        assert result.http_status == 206
        assert result.count == 32
        assert result.count_failed == 8
```

#### 8.2.2 Integration Tests: Mocked Google Places Pipeline

**File:** `backend/tests/test_search_pipeline_mocked.py`

```python
import pytest
import asyncio
from unittest.mock import AsyncMock, patch
from app.services.search import SearchService
from app.services.google_places import MockGooglePlaces

class TestSearchPipelineWithMocks:
    """Test complete search flow with mocked Google Places API."""
    
    @pytest.fixture
    def mock_google_places(self):
        """Provide mocked Google Places client."""
        return MockGooglePlaces(
            latency_ms=500,
            failure_rate=0.0  # 0% failures for baseline
        )
    
    @pytest.mark.asyncio
    async def test_successful_search_loads_all_leads(self, mock_google_places):
        """Baseline: successful search loads all 40 leads."""
        service = SearchService(google_places=mock_google_places)
        
        result = await service.search(
            industry="plumber",
            location="Cape Town",
            limit=40
        )
        
        assert result.status == "success"
        assert result.count == 40
        assert len(result.results) == 40
        assert all(r.name and r.phone for r in result.results)
    
    @pytest.mark.asyncio
    async def test_zero_results_returns_206_not_error(self, mock_google_places):
        """Genuine zero results → 206, clearly distinguishable from error."""
        mock_google_places.set_zero_results_for_query("nonexistent_industry")
        
        result = await service.search(
            industry="nonexistent_industry",
            location="Cape Town",
            limit=40
        )
        
        assert result.status == "success"  # Success, not error
        assert result.count == 0
        assert result.errors == []  # No errors
        assert result.http_status == 200  # Clear success signal
    
    @pytest.mark.asyncio
    async def test_text_search_timeout_is_retryable(self, mock_google_places):
        """When one text-search times out, error should be marked retryable."""
        mock_google_places.set_failure_for_variant(variant_idx=2, error="TIMEOUT")
        
        result = await service.search(
            industry="plumber",
            location="Cape Town",
            limit=40,
            max_retries=0  # Don't auto-retry; test error reporting
        )
        
        # Should still get some results from other variants
        assert result.status == "partial_success"
        error = next((e for e in result.errors if e["code"] == "TIMEOUT"), None)
        assert error is not None
        assert error["retryable"] is True
        # Leads from successful variants still included
        assert result.count > 0
    
    @pytest.mark.asyncio
    async def test_place_details_partial_failure(self, mock_google_places):
        """When some place_details fail, return partial results."""
        mock_google_places.set_failure_rate(0.1)  # 10% of place_details fail
        
        result = await service.search(
            industry="plumber",
            location="Cape Town",
            limit=40,
            max_retries=0
        )
        
        # Should have ~36 successful + ~4 partial (missing details)
        assert result.status == "partial_success"
        assert 35 <= result.count <= 40  # Some tolerance
        partial_leads = [r for r in result.results if not r.phone]
        assert len(partial_leads) >= 1  # At least some partials
    
    @pytest.mark.asyncio
    async def test_email_scraping_timeout_doesnt_block_other_leads(self, mock_google_places):
        """Email scraping timeout for one site shouldn't block others."""
        mock_google_places.set_email_timeout_for_place(place_id="slow_place")
        
        result = await service.search(
            industry="plumber",
            location="Cape Town",
            limit=40
        )
        
        # Should get all 40 leads, even if 1 email fails
        assert result.count == 40
        slow_lead = next((r for r in result.results if r.place_id == "slow_place"), None)
        assert slow_lead.email is None  # Email missing
        other_leads = [r for r in result.results if r.place_id != "slow_place"]
        assert all(r.email is not None for r in other_leads)  # Others have email
```

#### 8.2.3 Concurrency Tests: Bounded Pool Validation

**File:** `backend/tests/test_concurrency.py`

```python
import pytest
import asyncio
import time
from app.services.search import SearchService, ConcurrencyTracker
from app.services.google_places import MockGooglePlaces

class TestConcurrency:
    """Verify bounded concurrency implementation."""
    
    @pytest.mark.asyncio
    async def test_bounded_pool_respects_semaphore_limit(self):
        """Max 5 concurrent place_details requests at once."""
        tracker = ConcurrencyTracker()
        mock_google_places = MockGooglePlaces(latency_ms=1000)
        service = SearchService(
            google_places=mock_google_places,
            concurrency_tracker=tracker,
            place_details_semaphore_size=5
        )
        
        result = await service.search(
            industry="plumber",
            location="Cape Town",
            limit=100  # Request 100 leads
        )
        
        # Should have fetched ~100 place_details over time
        # but never more than 5 simultaneously
        assert tracker.max_concurrent_place_details == 5
        assert result.count == 100
    
    @pytest.mark.asyncio
    async def test_unbounded_pool_exceeds_rate_limits(self):
        """Unbounded concurrency hits rate limits (baseline for comparison)."""
        tracker = ConcurrencyTracker()
        mock_google_places = MockGooglePlaces(
            latency_ms=100,
            rate_limit_threshold=40  # 429 after 40 concurrent
        )
        service = SearchService(
            google_places=mock_google_places,
            concurrency_tracker=tracker,
            place_details_semaphore_size=None  # Unbounded
        )
        
        result = await service.search(
            industry="plumber",
            location="Cape Town",
            limit=100
        )
        
        # Unbounded should spike to 100+ concurrent
        assert tracker.max_concurrent_place_details > 80
        # Should hit rate limits
        assert result.status == "partial_success"
        rate_limit_errors = [e for e in result.errors if e["code"] == "RATE_LIMITED"]
        assert len(rate_limit_errors) > 0
    
    @pytest.mark.asyncio
    async def test_latency_bounded_vs_unbounded(self):
        """Compare latency: bounded ~26s vs unbounded ~14s (tradeoff)."""
        mock_google_places = MockGooglePlaces(latency_ms=400)
        
        # Test unbounded
        start = time.time()
        service_unbounded = SearchService(
            google_places=mock_google_places,
            place_details_semaphore_size=None
        )
        result_unbounded = await service_unbounded.search(
            industry="plumber",
            location="Cape Town",
            limit=40
        )
        latency_unbounded = time.time() - start
        
        # Test bounded
        start = time.time()
        service_bounded = SearchService(
            google_places=mock_google_places,
            place_details_semaphore_size=5
        )
        result_bounded = await service_bounded.search(
            industry="plumber",
            location="Cape Town",
            limit=40
        )
        latency_bounded = time.time() - start
        
        # Unbounded should be ~2x faster, but causes rate limits
        assert latency_unbounded < latency_bounded
        assert latency_unbounded < 15  # ~2s text-search + 10-14s details
        assert latency_bounded < 35    # ~2s text-search + 24-30s details
        
        # Both should return full results with mocked provider
        assert result_unbounded.count == 40
        assert result_bounded.count == 40
```

#### 8.2.4 E2E Tests: Frontend Error Handling

**File:** `frontend/src/__tests__/e2e/SearchErrorScenarios.test.tsx`

```tsx
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchForm } from "../../components/SearchForm";
import * as API from "../../api";

jest.mock("../../api");

describe("SearchForm - Error Scenarios", () => {
  
  it("displays 'No results' message for genuine zero-result search", async () => {
    (API.search as jest.Mock).mockResolvedValue({
      status: "success",
      count: 0,
      results: [],
      errors: []
    });
    
    render(<SearchForm />);
    
    await userEvent.type(screen.getByPlaceholderText("Industry"), "plumber");
    await userEvent.type(screen.getByPlaceholderText("Location"), "Cape Town");
    await userEvent.click(screen.getByText("Search"));
    
    await waitFor(() => {
      expect(screen.getByText(/No results found/)).toBeInTheDocument();
      expect(screen.queryByText(/Search failed/)).not.toBeInTheDocument();
    });
  });
  
  it("displays 'Search failed' for 408 timeout with retry option", async () => {
    (API.search as jest.Mock).mockRejectedValue({
      status: 408,
      errors: [{ code: "TIMEOUT", message: "Request exceeded 20s", retryable: true }]
    });
    
    render(<SearchForm />);
    
    await userEvent.type(screen.getByPlaceholderText("Industry"), "plumber");
    await userEvent.type(screen.getByPlaceholderText("Location"), "Cape Town");
    await userEvent.click(screen.getByText("Search"));
    
    await waitFor(() => {
      expect(screen.getByText(/Search failed/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Try again/ })).toBeInTheDocument();
    });
  });
  
  it("displays 'Partial results' for 206 response", async () => {
    (API.search as jest.Mock).mockResolvedValue({
      status: "partial_success",
      count: 32,
      count_failed: 8,
      results: [/* 32 valid leads */],
      errors: [
        { phase: "place_details", code: "TIMEOUT", message: "..." }
      ]
    });
    
    render(<SearchForm />);
    
    await userEvent.type(screen.getByPlaceholderText("Industry"), "plumber");
    await userEvent.type(screen.getByPlaceholderText("Location"), "Cape Town");
    await userEvent.click(screen.getByText("Search"));
    
    await waitFor(() => {
      expect(screen.getByText(/Partial results/)).toBeInTheDocument();
      expect(screen.getByText(/32 leads loaded, 8 failed/)).toBeInTheDocument();
      expect(screen.getByText(/loaded 32 results/)).toBeInTheDocument();
    });
  });
  
  it("does not display error for rate limit when retryable", async () => {
    (API.search as jest.Mock)
      .mockRejectedValueOnce({ status: 429 })
      .mockResolvedValueOnce({
        status: "success",
        count: 40,
        results: [/* ... */]
      });
    
    render(<SearchForm />);
    
    await userEvent.type(screen.getByPlaceholderText("Industry"), "plumber");
    await userEvent.type(screen.getByPlaceholderText("Location"), "Cape Town");
    await userEvent.click(screen.getByText("Search"));
    
    // Should show loading, then auto-retry
    await waitFor(() => {
      expect(screen.getByText(/loaded 40 results/)).toBeInTheDocument();
    });
    
    // User should not see rate-limit error message
    expect(screen.queryByText(/too many requests/i)).not.toBeInTheDocument();
  });
});
```

### 8.3 Running Tests

**Command reference:**

```bash
# Backend tests
cd backend

# Run all tests
pytest tests/

# Run specific category
pytest tests/test_error_handling.py -v
pytest tests/test_search_pipeline_mocked.py -v
pytest tests/test_concurrency.py -v

# Run with coverage
pytest tests/ --cov=app --cov-report=html

# Frontend tests
cd frontend

# Run all tests
npm test

# Run specific file
npm test SearchErrorScenarios.test.tsx

# Run with coverage
npm test -- --coverage
```

---

## 9. Exact Files Likely to Require Modification

### Backend Changes

| File | Current State | Required Changes | Priority |
|------|---------------|------------------|----------|
| `backend/app/routes/search.py` | Routes to SearchService | Add error classification; return new ErrorResponse wrapper | HIGH |
| `backend/app/services/search.py` | Sequential + unbounded place_details | Implement bounded semaphore; partial-result handling; phase timing | HIGH |
| `backend/app/services/google_places.py` | No error classification | Add ErrorClassifier; map Google errors to HTTP status codes | HIGH |
| `backend/app/models/responses.py` | BasicLeadResponse only | Add ErrorResponse with errors[], metadata, http_status | HIGH |
| `backend/app/services/email_scraper.py` | No timeout, kills late sites | Add per-site timeout; graceful degradation | MEDIUM |
| `backend/app/middleware/retry.py` | None | Create retry middleware with exponential backoff | MEDIUM |
| `backend/app/services/circuit_breaker.py` | None | Create circuit breaker for Google Places | LOW |
| `backend/tests/test_*.py` | Minimal tests | Add all test categories from §8.2 | MEDIUM |

### Frontend Changes

| File | Current State | Required Changes | Priority |
|------|---------------|------------------|----------|
| `frontend/src/pages/Search.tsx` | Displays results, no error handling | Distinguish 200/206/4xx; show appropriate message | HIGH |
| `frontend/src/api.ts` | No retry logic | Add client-side retry for 408/429/503 | MEDIUM |
| `frontend/src/components/SearchForm.tsx` | No error UI | Add error alerts, retry button | HIGH |
| `frontend/src/__tests__/e2e/*.tsx` | No error scenario tests | Add E2E tests from §8.2.4 | MEDIUM |

### Deployment/Config Changes

| File | Current State | Required Changes | Priority |
|------|---------------|------------------|----------|
| `.env.example` | Missing defaults | Add `PLACE_DETAILS_CONCURRENCY=5`, `SEARCH_TIMEOUT_SEC=30`, etc. | MEDIUM |
| `docker-compose.yml` | None | Optional: healthcheck endpoint | LOW |
| `docs/README.md` | No concurrency docs | Add section explaining bounded concurrency rationale | LOW |

---

## 10. Risks, Assumptions & Unresolved Questions

### 10.1 Risks

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|-----------|
| **Bounded pool too small (5)** | Medium | Users wait 25-30s instead of 14s, may abandon | Tune to 8 after benchmarking; monitor p95 latency |
| **Circuit breaker flapping** | Low | Oscillates between open/half-open repeatedly | Use non-linear recovery timeout (exponential) |
| **Email scraping budget (30s) causes timeout** | Medium | No emails scraped, but leads still usable | 30s is best-effort; clearly document as optional |
| **Retry storm on 429** | Medium | Retries hammer rate-limited provider harder | Exponential backoff + jitter; respect Retry-After header |
| **Frontend doesn't update for new error format** | High | 206 responses treated as failure | QA testing before deployment |
| **Existing integrations break** | Medium | Frontend/mobile apps hardcoded for old response | Versioned API endpoint; deprecation grace period |

### 10.2 Assumptions

1. **Google Places API quota is per-API-key, shared across all users**
   - Assumption: Yes (typical for Google Cloud)
   - **Need to verify:** Check Google Cloud Console quota model
   
2. **Email scraping is optional enrichment, not critical path**
   - Assumption: Yes (based on code structure)
   - **Need to verify:** Ask product: is email field required or nice-to-have?
   
3. **Frontend can handle 206 Partial Content responses**
   - Assumption: Yes (HTTP spec)
   - **Need to verify:** Test with actual frontend code
   
4. **5-10 concurrent place_details requests is safe**
   - Assumption: Based on typical SaaS rate limits
   - **Need to verify:** Check actual Google Places API documentation for concurrency limits
   
5. **Mocked tests are sufficient for validation**
   - Assumption: Yes (integration tests don't use live API)
   - **Need to verify:** Need small staging environment for one real integration test

### 10.3 Unresolved Questions

| Question | Owner | Action |
|----------|-------|--------|
| What is the actual Google Places API rate limit per API key? | DevOps/Google Cloud Console | Check quotas; document in README |
| Is email scraping required for MVP or nice-to-have? | Product Manager | Confirm; impacts whether to add retry logic |
| What's the acceptable max latency for search? (14s or 25s?) | Product/UX | Set SLA; tune concurrency accordingly |
| Do existing mobile/web clients hardcode response format? | Mobile Team | Check; impacts API versioning strategy |
| Should partial results (206) trigger an alert email to support? | Support/Product | Decide monitoring/alerting rules |
| How many concurrent users do we expect in first 6 months? | Sales/Success | Helps validate 5-worker pool size |

---

## 11. Summary: Five Most Important Problems (Ranked by Severity)

### 🔴 **1. CRITICAL: Zero-Result Detection is Broken**

**Problem:** App returns HTTP 502/error state for genuine zero-result searches, indistinguishable from API failures. Users cannot tell if search failed or truly returned no results.

**Evidence:** 
- [backend/app/routes/search.py:45-50] Returns 502 for empty list
- [frontend/src/pages/Search.tsx:30] Treats 502 like search error
- No error classification exists

**Impact:** 
- Users retry broken searches thinking system is down
- Frustration, support tickets, churn
- Affects user perception of reliability

**Fix:** Implement error classification (§7.1); return 200 for zero results, 206 for partial success, 4xx/5xx for actual errors.

**Effort:** ~4-6 hours
**Blocking:** Everything else

---

### 🔴 **2. CRITICAL: Unbounded Concurrency Will Rate-Limit on Multi-User Load**

**Problem:** Current code fires 40 concurrent `place_details` requests instantly. At 2+ concurrent users, spikes to 80+ requests/sec, triggering Google 429 rate limits. All users fail.

**Evidence:**
- [backend/app/services/search.py:120-130] No semaphore on place_details loop
- Google rate limits: 60 req/min typical → 1 req/sec sustained safe
- Current: 40 req/sec = 40x over limit

**Impact:**
- Complete service blackout at 2+ concurrent users
- 100% search failure rate under light load
- Not deployable to production

**Fix:** Implement bounded semaphore (5-8 workers) + circuit breaker (§7.3-7.4).

**Effort:** ~6-8 hours
**Blocking:** MVP deployment

---

### 🟠 **3. HIGH: No Partial-Result Handling**

**Problem:** When one `place_details` fails, entire search fails. If 1 of 40 details timeouts, user gets 0 leads instead of 39.

**Evidence:**
- [backend/app/services/search.py:140] `asyncio.gather()` without `return_exceptions=True`
- Single failure → all fail

**Impact:**
- High perceived error rate even when majority of data available
- Users abandon "broken" searches
- Lost leads, lost opportunities

**Fix:** Use `asyncio.gather(..., return_exceptions=True)` + partial-result response (§7.1).

**Effort:** ~3-4 hours
**Blocking:** #2 (blocked until concurrency fixed)

---

### 🟠 **4. HIGH: Email Scraping Has No Timeout, Unfairly Kills Late Sites**

**Problem:** Email scraping runs in parallel with no semaphore, 10s budget hardcoded. Last site to respond is killed; no emails for otherwise successful businesses.

**Evidence:**
- [backend/app/services/email_scraper.py:50-60] No per-site timeout
- 10s global timeout shared across all sites
- No graceful degradation

**Impact:**
- ~20-30% of leads missing email (worst-case last sites)
- Product feels incomplete
- Lower perceived quality

**Fix:** Implement per-site timeout (2-3s) + 30s budget; graceful degradation (email optional).

**Effort:** ~2-3 hours
**Blocking:** #2 (depends on concurrency fix)

---

### 🟡 **5. MEDIUM: No Retry Logic or Transient Error Handling**

**Problem:** Transient errors (timeout, 503) fail immediately. No exponential backoff. Rate-limited responses (429) not retried.

**Evidence:**
- [backend/app/routes/search.py:50] Exception → 502, no retry
- No retry middleware
- No circuit breaker

**Impact:**
- Real network glitches cause false failures
- Users lose leads due to transient network blip
- Unnecessarily high perceived error rate

**Fix:** Implement exponential backoff (§7.3) + circuit breaker (§7.4).

**Effort:** ~4-5 hours
**Blocking:** #2, #3

---

## 12. Recommended Investigation/Implementation Sequence

**Phase 1 (Immediate - Blockers):**
1. Verify Google Places API rate limits (1 hour) → document in README
2. Implement error classification (§7.1) → 4-6 hours
3. Implement bounded semaphore (§5.3) → 6-8 hours
4. Implement partial-result handling (§7.1) → 3-4 hours
5. Add basic unit tests (§8.2.1) → 2-3 hours

**Phase 2 (High Priority - Reliability):**
6. Implement email scraping timeout (§7.4) → 2-3 hours
7. Add integration tests with mocks (§8.2.2) → 4-5 hours
8. Implement retry middleware (§7.3) → 4-5 hours
9. Update frontend error UI (§8.2.4) → 3-4 hours
10. Add E2E tests (§8.2.4) → 4-5 hours

**Phase 3 (Advanced - Optimization):**
11. Implement circuit breaker (§7.4) → 2-3 hours
12. Run full benchmark suite (§6) → 8-10 hours
13. Tune semaphore sizes based on benchmarks → 2-3 hours

**Timeline:**
- Phase 1: ~24 hours (1 dev, 3 days)
- Phase 2: ~20 hours (1-2 devs, 2-3 days)
- Phase 3: ~15 hours (1-2 devs, 2 days)
- **Total: ~59 hours** (2 weeks with 1-2 devs)

**Go/No-Go Decision:** After Phase 1 completion, benchmark against competitor and existing code. If latency <20s and concurrency supports 5+ concurrent users, Phase 1 is shippable MVP.

---

**End of Audit Report**

*Report Date: 2024-12-06*  
*Repository: nyamfusima/Lead-AI*  
*Audit Type: Performance & Reliability Engineering*  
*Status: Investigation Complete, Implementation Pending*
