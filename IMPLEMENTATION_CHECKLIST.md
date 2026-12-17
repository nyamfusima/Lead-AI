# AutoReach Reliability Implementation Checklist

## Phase 1: Critical Fixes (Priority: NOW)

### Pre-Implementation
- [ ] Read `PERFORMANCE_AUDIT_PART1.md` sections 1-3 (Architecture & Failure Modes)
- [ ] Verify Google Places API rate limits in Google Cloud Console
- [ ] Confirm email scraping is optional enrichment, not critical path
- [ ] Review existing tests to understand test infrastructure

### 1. Error Classification Framework

**What:** Create new error types and HTTP status codes to distinguish genuine zero-results from API failures.

**Files to modify:**
- [ ] Create `backend/app/models/responses.py` → Add `ErrorResponse` class with:
  - `status: str` (success, partial_success, error)
  - `count: int` and `count_failed: int`
  - `results: List[Lead]`
  - `errors: List[ErrorDetail]` with code, message, retryable flag
  - `http_status: int` (200, 206, 400, 408, 429, 502, 503)
  - `metadata: dict` with timing and concurrency info

**Reference:** `PERFORMANCE_AUDIT_PART2.md` §7.1 (copy ErrorResponse class)

**Tests:**
- [ ] Add `backend/tests/test_error_handling.py` (copy from `PERFORMANCE_AUDIT_PART3.md` §8.2.1)

**Validation:**
```bash
pytest backend/tests/test_error_handling.py -v
# Should pass: test_zero_results_returns_200_with_count_zero
# Should pass: test_timeout_error_returns_408_retryable
# Should pass: test_rate_limit_error_returns_429
```

### 2. Bounded Concurrency for Place Details

**What:** Replace unlimited concurrent requests with bounded semaphore (5 workers).

**Files to modify:**
- [ ] `backend/app/services/search.py`:
  - Change line ~120 from: `place_ids = [...];results = await asyncio.gather(*[place_details(pid) for pid in place_ids])`
  - To: Semaphore-wrapped version (copy from `PERFORMANCE_AUDIT_PART2.md` §5.3)
  - Add return_exceptions=True to asyncio.gather()

**Code template:**
```python
semaphore = asyncio.Semaphore(5)  # 5 concurrent details requests

async def bounded_place_details(place_id):
    async with semaphore:
        return await place_details(place_id)

tasks = [bounded_place_details(pid) for pid in place_ids]
results = await asyncio.gather(*tasks, return_exceptions=True)
```

**Tests:**
- [ ] Add `backend/tests/test_concurrency.py` (copy from `PERFORMANCE_AUDIT_PART3.md` §8.2.3)

**Validation:**
```bash
pytest backend/tests/test_concurrency.py::TestConcurrency::test_bounded_pool_respects_semaphore_limit -v
# Should show max_concurrent_place_details == 5
```

### 3. Bounded Concurrency for Text Search

**What:** Limit text_search to 2 concurrent (instead of 4 all at once).

**Files to modify:**
- [ ] `backend/app/services/search.py`:
  - Change line ~60 from: `variants = [text_search(q1), text_search(q2), text_search(q3), text_search(q4)]; results = await asyncio.gather(*variants)`
  - To: Semaphore-wrapped version with semaphore_size=2

**Code template:**
```python
text_search_semaphore = asyncio.Semaphore(2)

async def bounded_text_search(query):
    async with text_search_semaphore:
        return await text_search(query)

searches = [
    bounded_text_search(variant1),
    bounded_text_search(variant2),
    bounded_text_search(variant3),
    bounded_text_search(variant4),
]
results = await asyncio.gather(*searches, return_exceptions=True)
```

### 4. Partial Result Handling

**What:** When some place_details fail, return the successful ones (39/40) instead of failing entire search.

**Files to modify:**
- [ ] `backend/app/services/search.py`:
  - Add partial success logic: separate successful results from exceptions
  - Return ErrorResponse with status="partial_success" if failures exist
  - Collect error details for each failed place_detail

**Code template:**
```python
results = await asyncio.gather(*tasks, return_exceptions=True)

successful = []
failed_errors = []

for i, result in enumerate(results):
    if isinstance(result, Exception):
        failed_errors.append({
            "phase": "place_details",
            "place_id": place_ids[i],
            "code": type(result).__name__,
            "retryable": is_retryable(result)
        })
    else:
        successful.append(result)

if failed_errors:
    return ErrorResponse(
        status="partial_success",
        count=len(successful),
        count_failed=len(failed_errors),
        results=successful,
        errors=failed_errors,
        http_status=206
    )
```

**Tests:**
- [ ] Add test to `backend/tests/test_search_pipeline_mocked.py` (copy from `PERFORMANCE_AUDIT_PART3.md` §8.2.2)

**Validation:**
```bash
pytest backend/tests/test_search_pipeline_mocked.py::TestSearchPipeline::test_place_details_partial_failure -v
# Should return partial_success with count < 40
```

### 5. Update Search Route to Return New Response Format

**Files to modify:**
- [ ] `backend/app/routes/search.py`:
  - Change all return statements to use ErrorResponse
  - Return correct HTTP status codes (200, 206, 400, 408, 429, 502, 503)
  - Never return 502 for zero results

**Code template:**
```python
@app.post("/api/search")
async def search(request: SearchRequest):
    try:
        result = await search_service.search(
            industry=request.industry,
            location=request.location,
            limit=request.limit
        )
        return JSONResponse(
            status_code=result.http_status,
            content=result.dict()
        )
    except GooglePlacesError as e:
        # Map to appropriate error code
        error_response = ErrorResponse.from_error(e)
        return JSONResponse(
            status_code=error_response.http_status,
            content=error_response.dict()
        )
```

**Validation:**
```bash
# Test with zero results
curl -X POST http://localhost:8000/api/search \
  -H "Content-Type: application/json" \
  -d '{"industry": "nonexistent", "location": "nowhere"}' \
  -v
# Should return HTTP 200 (not 502) with count=0 and status="success"

# Test with partial failure
# (requires mock setup, see tests)
```

### Phase 1 Sign-Off

After completing steps 1-5, run:

```bash
# Backend tests
pytest backend/tests/test_error_handling.py -v
pytest backend/tests/test_concurrency.py -v
pytest backend/tests/test_search_pipeline_mocked.py -v

# Integration test (manual)
python backend/scripts/benchmark_search.py --strategy=bounded-5 --num-leads=40 --latency-ms=500

# Should show:
# - Latency: ~24-28 seconds ✓
# - Max concurrency: ≤5 for place_details ✓
# - Success rate: 100% (mocked) ✓
# - Partial failures isolated: 1 failure = 39/40 leads ✓
```

**Go/No-Go Criteria for Phase 1:**
- [ ] Zero results return HTTP 200 (not 502)
- [ ] Latency is 20-30 seconds
- [ ] Max concurrency observed ≤ 5
- [ ] Partial failures return 39/40, not 0/40
- [ ] All unit tests pass
- [ ] No concurrency violations in benchmark

---

## Phase 2: Reliability Improvements (Next Priority)

### 6. Email Scraping Per-Site Timeout

**Files to modify:**
- [ ] `backend/app/services/email_scraper.py`:
  - Add per-site timeout (3 seconds)
  - Catch timeout exceptions per site (don't cascade)
  - Return partial lead without email if timeout
  - Keep overall budget at 30 seconds

**Code template:**
```python
async def scrape_email_for_lead(lead, timeout_sec=3):
    try:
        async with asyncio.timeout(timeout_sec):
            return await _scrape_email_from_website(lead.website)
    except asyncio.TimeoutError:
        return None  # graceful degradation

# In search pipeline:
lead.email = await scrape_email_for_lead(lead, timeout_sec=3)
# If timeout, lead still has name/phone/website, just missing email
```

### 7. Frontend Error UI Updates

**Files to modify:**
- [ ] `frontend/src/pages/Search.tsx`:
  - Check response status (200 vs 206 vs 4xx)
  - Show different UI for each case

**Code template:**
```tsx
if (response.status === "success" && response.count === 0) {
  return <Alert title="No results" message="No businesses found" />;
}

if (response.status === "partial_success") {
  return (
    <Alert title="Partial results" 
      message={`${response.count} leads loaded, ${response.count_failed} incomplete`} />
  );
}

if (response.status === "error") {
  const error = response.errors[0];
  if (error.code === "TIMEOUT" && error.retryable) {
    return <Button onClick={retry}>Try again</Button>;
  }
  return <Alert title="Search failed" message={error.message} />;
}
```

### 8. Retry Middleware

**Files to create:**
- [ ] `backend/app/middleware/retry.py`:
  - Implement exponential backoff
  - Respect Retry-After header
  - Only retry retryable errors (408, 429, 503)

**Reference:** `PERFORMANCE_AUDIT_PART2.md` §7.3 (copy retry function)

### 9. Integration Tests with Mocked Provider

**Files to create:**
- [ ] `backend/tests/test_search_pipeline_mocked.py` (complete, copy from `PERFORMANCE_AUDIT_PART3.md` §8.2.2)

**Run:**
```bash
pytest backend/tests/test_search_pipeline_mocked.py -v --tb=short
```

### 10. E2E Tests for Error Scenarios

**Files to create:**
- [ ] `frontend/src/__tests__/e2e/SearchErrorScenarios.test.tsx` (copy from `PERFORMANCE_AUDIT_PART3.md` §8.2.4)

**Run:**
```bash
npm test SearchErrorScenarios.test.tsx
```

**Phase 2 Sign-Off:**
- [ ] All Phase 1 tests still pass
- [ ] Email scraping gracefully handles timeouts
- [ ] Frontend shows correct UI for 200/206/4xx
- [ ] Integration tests pass (40 mocked place_details)
- [ ] E2E tests pass (error scenarios)
- [ ] No regressions in existing functionality

---

## Phase 3: Advanced Optimization (Future)

### 11. Circuit Breaker

**Files to create:**
- [ ] `backend/app/services/circuit_breaker.py` (copy from `PERFORMANCE_AUDIT_PART2.md` §7.4)

### 12. Full Benchmark Suite

**Files to create:**
- [ ] `backend/scripts/benchmark_search.py` with:
  - Mocked Google Places API
  - Different latencies (500ms, 2s, 20s)
  - Different failure rates (0%, 5%, 15%)
  - Varying concurrent user loads

**Reference:** `PERFORMANCE_AUDIT_PART2.md` §6 (benchmark design)

### 13. Tune Semaphore Sizes Based on Benchmarks

**Use benchmark results to decide:**
- Is 5 place_details workers optimal, or should it be 8?
- Is 2 text_search workers enough, or should it be 3?
- What's the actual p95 latency across different scenarios?

---

## Testing Commands Quick Reference

```bash
# Run all backend tests
pytest backend/tests/ -v

# Run specific test category
pytest backend/tests/test_error_handling.py -v
pytest backend/tests/test_concurrency.py -v
pytest backend/tests/test_search_pipeline_mocked.py -v

# Run with coverage
pytest backend/tests/ --cov=app --cov-report=html

# Run frontend tests
npm test

# Run specific E2E test file
npm test SearchErrorScenarios.test.tsx

# Run specific test case
pytest backend/tests/test_concurrency.py::TestConcurrency::test_bounded_pool_respects_semaphore_limit -v

# Run with live output (no capture)
pytest backend/tests/test_concurrency.py -v -s
```

---

## Common Issues & Troubleshooting

### "asyncio.TimeoutError not caught"
**Problem:** Timeout exceptions are being raised instead of handled.
**Solution:** Ensure you're catching both `asyncio.TimeoutError` and `httpx.TimeoutException`:
```python
except (asyncio.TimeoutError, httpx.TimeoutException):
    # handle timeout
```

### "Max concurrency is 40 instead of 5"
**Problem:** Semaphore not being applied correctly.
**Solution:** Verify semaphore is being used in all concurrent paths:
- [ ] `bounded_place_details()` wraps every place_details call
- [ ] `bounded_text_search()` wraps every text_search call
- [ ] asyncio.gather() includes all tasks from bounded wrappers
- [ ] No other concurrent paths calling the unwrapped versions

### "Frontend not showing partial results"
**Problem:** Response object not being parsed correctly.
**Solution:** Check response schema:
- [ ] Response includes `status` field (not just `count`)
- [ ] Response includes `count_failed` field for partial results
- [ ] Frontend checks `response.status === "partial_success"` (not just count)

### "Tests timing out"
**Problem:** Mocked provider is too slow or hanging.
**Solution:** Add explicit timeout to test:
```python
@pytest.mark.asyncio
async def test_something():
    # Test code here (must complete within 10s)
    pass

# or use pytest timeout plugin:
pytest backend/tests/ --timeout=10
```

---

## Documentation Updates

After implementation:

- [ ] Update `README.md` with:
  - New response format and status codes (200, 206, 408, 429, 502, 503)
  - Why bounded concurrency was chosen (rate limit safety)
  - Configuration options (PLACE_DETAILS_CONCURRENCY, SEARCH_TIMEOUT_SEC, etc.)

- [ ] Add `.env.example` with new settings:
  ```
  PLACE_DETAILS_CONCURRENCY=5
  TEXT_SEARCH_CONCURRENCY=2
  EMAIL_SCRAPING_TIMEOUT_SEC=3
  SEARCH_TIMEOUT_SEC=30
  RETRY_MAX_ATTEMPTS=2
  CIRCUIT_BREAKER_FAILURE_THRESHOLD=5
  ```

- [ ] Update API documentation (if exists) with new error response format

---

## Sign-Off Templates

### Phase 1 Sign-Off (After steps 1-5)

```
Phase 1 Complete: ___________
Date: ___________
Reviewer: ___________

Checklist:
[ ] All unit tests pass (test_error_handling.py)
[ ] Zero results return HTTP 200 (not 502)
[ ] Bounded concurrency implementation verified
[ ] Partial results working (39/40 leads on 1 failure)
[ ] Benchmark meets latency target (<30s)
[ ] Benchmark shows ≤5 max concurrency
[ ] No regressions in existing functionality
[ ] Code reviewed for quality/style

Notes:
_________________________________

Ready to merge: [ ] Yes [ ] No
```

### Phase 2 Sign-Off (After steps 6-10)

```
Phase 2 Complete: ___________
Date: ___________
Reviewer: ___________

Checklist:
[ ] Email scraping handles timeouts gracefully
[ ] Frontend shows correct error UI for all status codes
[ ] Integration tests pass (mocked provider)
[ ] E2E tests pass (error scenarios)
[ ] Retry logic working for 408/429/503
[ ] No regressions from Phase 1

Notes:
_________________________________

Ready to production: [ ] Yes [ ] No
```

---

## Performance Targets

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Search latency (40 leads, 1 user) | 20-30s | _____ | [ ] |
| Max concurrency (place_details) | ≤5 | _____ | [ ] |
| Rate limit risk (2 users) | Safe | _____ | [ ] |
| Partial result handling | 39/40 → 206 | _____ | [ ] |
| Zero-result signal | HTTP 200 | _____ | [ ] |
| Email enrichment success | ≥85% | _____ | [ ] |

---

**Last Updated:** December 6, 2024  
**Status:** Ready for Phase 1 implementation
