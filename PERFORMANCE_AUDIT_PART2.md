# AutoReach Performance & Reliability Engineering Audit
## Part 2: Concurrency Strategy & Benchmarking

---

## 5. Concurrency Strategy Comparison

### 5.1 Option 1: Sequential Execution (Current Partial Approach)

**What it means:**
```python
# Fetch all details one at a time
for place_id in place_ids:
    details = await place_details(place_id)  # wait for each
```

**Latency Estimate (40 leads):**
- Text-search (4 × 2s): 8s
- Place details (40 × 2s): 80s
- Email scraping (40 × 2s): 80s
- **Total: ~168s** (3 minutes per search)

**Pros:**
- ✓ Minimal resource consumption
- ✓ Fair to provider (no sudden spikes)
- ✓ No race conditions
- ✓ Predictable error handling

**Cons:**
- ✗ Unacceptably slow (users abandon)
- ✗ Higher total request count (more timeouts)
- ✗ Ties up backend worker threads

**Verdict:** **Not viable for user-facing search.**

---

### 5.2 Option 2: Unrestricted Parallel Execution (Current Approach)

**What it means:**
```python
# Start all requests concurrently
tasks = [place_details(place_id) for place_id in place_ids]
await asyncio.gather(*tasks)  # No limit
```

**Latency Estimate (40 leads):**
- Text-search (4 parallel × 2s): 2s
- Place details (40 parallel × 2s): 2s
- Email scraping (10 parallel × 2s, 10s limit): 10s
- **Total: ~14s** (acceptable)

**Concurrency Peaks:**
- Google Places API: 40 simultaneous requests
- Email scraping: 10-15 simultaneous requests
- Local: 50+ concurrent connections

**Pros:**
- ✓ Fast (14s total)
- ✓ Acceptable UX

**Cons:**
- ✗ **High provider rate-limit risk** (40 req/s to Google)
- ✗ All-or-nothing failure (1 timeout fails entire batch of 40)
- ✗ No backoff on 429 Too Many Requests
- ✗ Spiky quota consumption (40 quota points instantly)
- ✗ Email scraper unfairly kills late sites
- ✗ Hard to debug; cascading failures unclear

**Rate-Limit Risk Assessment:**
```
Google Places API quotas (typical):
- Text Search: 60 req/min per API key
- Place Details: 60 req/min per API key

AutoReach Usage Per Search:
- Text Search: 4 req = ~4% of quota
- Place Details: 40 req = ~67% of quota ⚠️

If 2 concurrent users search:
- 80 place-detail requests in 2 seconds
- Google rate-limits (429)
- Both searches fail
```

**Verdict:** **Current implementation; works for <5 concurrent users, breaks beyond that.**

---

### 5.3 Option 3: Bounded Concurrency with Worker Pool/Semaphore (Recommended)

**What it means:**
```python
# Limit to N concurrent requests at once
semaphore = asyncio.Semaphore(5)

async def bounded_place_details(place_id):
    async with semaphore:
        return await place_details(place_id)

tasks = [bounded_place_details(pid) for pid in place_ids]
await asyncio.gather(*tasks)
```

**Concurrency Bounds:**
- Text-search: 2 at a time (reduce 4 → 2)
- Place details: 5 at a time (reduce 40 → 5)
- Email scraping: 5 workers + 30s budget (instead of 10s)

**Latency Estimate (40 leads):**
- Text-search (2 parallel, 4 queries, re-queue): 2 + 2 + 2 + 2 = 8s worst case, ~4s typical
- Place details (5 at a time, 40 leads, 2s each): (40 / 5) × 2 = 16s
- Email scraping (5 workers, 120 URLs, 2s each): (120 / 5) × 2 = 48s, **but 30s budget = shorter**
- **Total: ~24-28s** (acceptable, predictable)

**Concurrency Peaks:**
- Google Places API: 2-5 simultaneous requests
- Email scraping: 5 simultaneous requests
- Local: 10 concurrent connections

**Provider Quota Impact:**
```
Per search:
- Text-search: 4 requests (unchanged)
- Place details: 40 requests (unchanged)
- Total: 44 quota points

With bounded concurrency:
- Spread over 20-30 seconds instead of 2 seconds
- Quota consumption rate: ~1.5-2 req/sec (vs 20+ req/sec)
- Much safer on shared quota
```

**Error Handling:**
```python
# If 1 place-detail fails, only 1 lead gets partial data
# Other 39 continue unaffected
# Can report: "Loaded 39/40 leads (1 failed)"
```

**Pros:**
- ✓ Latency still acceptable (24-28s)
- ✓ **Much safer on rate limits** (5 req/s vs 40 req/s)
- ✓ Errors isolated (1 failure doesn't cascade)
- ✓ Debuggable (can see which phase is slow)
- ✓ Scales to 10+ concurrent users
- ✓ Backoff-friendly (can retry failed individual requests)

**Cons:**
- ✗ Slightly slower than unbounded (24s vs 14s)
- ✗ More complex code
- ✗ Requires tuning optimal pool sizes

**Parameter Tuning:**

| Phase | Current | Recommended | Reason |
|-------|---------|-------------|--------|
| Text-search concurrency | 4 | 2 | Google limits 60 req/min; safer to stagger |
| Place details concurrency | 40 | 5-8 | Quota safety; isolate errors |
| Email scraping concurrency | ~10 | 5 | Fair deadline; predictable |
| Email scraping budget | 10s | 30s | Current kills too many late sites |
| Retry limit | 0 | 2 | Transient errors should retry |
| Retry backoff | — | exponential 100ms, 500ms, 2s | Respect rate limits |

**Verdict:** **Best approach for a multi-tenant SaaS. Scales safely, debuggable, good UX latency.**

---

## 6. Proposed Benchmark Experiments

### 6.1 Test Infrastructure

**Goal:** Measure latency, concurrency, and reliability without live Google API calls.

**Setup:**

```python
# Mock Google Places API responses
class MockGooglePlaces:
    async def text_search(self, query: str, latency_ms: int = 500) -> dict:
        """Simulate Google response with configurable latency."""
        await asyncio.sleep(latency_ms / 1000)
        if random.random() < 0.05:  # 5% failure rate
            raise TimeoutError("Mock timeout")
        # Return 20 results
        return {"results": [{"place_id": f"pid_{i}"} for i in range(20)]}
    
    async def place_details(self, place_id: str, latency_ms: int = 400, 
                           fail_rate: float = 0.02) -> dict:
        """Simulate place details with configurable failure rate."""
        await asyncio.sleep(latency_ms / 1000)
        if random.random() < fail_rate:
            raise TimeoutError("Mock timeout")
        return {"name": "Business", "phone": "123", "rating": 4.5}
```

**Test Harness:**

```python
@dataclass
class BenchmarkResult:
    name: str
    total_latency_ms: float
    p50_latency_ms: float
    p95_latency_ms: float
    max_concurrency_observed: int
    successful_requests: int
    failed_requests: int
    partial_results: int
    quota_points_used: int
    

async def benchmark_search_strategy(
    strategy: str,  # "sequential", "unbounded", "bounded_pool"
    num_leads: int,  # 40, 100, 200
    provider_latency_ms: int,  # 500, 2000
    failure_rate: float,  # 0.0, 0.05, 0.10
    num_concurrent_users: int,  # 1, 5, 10
) -> BenchmarkResult:
    """Run a search through the pipeline with mocked provider."""
    
    # Instrument to count concurrent requests in real-time
    concurrent_counter = ConcurrencyCounter()
    
    start = time.time()
    result = await search_businesses_with_mocks(
        industry="plumber",
        location="Cape Town",
        limit=num_leads,
        mock_latency=provider_latency_ms,
        mock_failure_rate=failure_rate,
        concurrency_tracker=concurrent_counter,
    )
    elapsed_ms = (time.time() - start) * 1000
    
    return BenchmarkResult(
        name=strategy,
        total_latency_ms=elapsed_ms,
        p50_latency_ms=...,  # from request histogram
        p95_latency_ms=...,
        max_concurrency_observed=concurrent_counter.max_observed,
        successful_requests=len(result.leads),
        failed_requests=len(result.failed_places),
        partial_results=len([r for r in result.leads if r.email is None]),
        quota_points_used=(len(result.leads) * 2) + 4,  # details + text-search
    )
```

### 6.2 Test Matrix

**Run these combinations and collect metrics:**

```
Strategies: [sequential, unbounded, bounded_5, bounded_8]
Num Leads: [20, 40, 100]
Provider Latency: [500ms normal, 2000ms slow, 20000ms timeout]
Failure Rate: [0% ideal, 5% real-world, 15% degraded]
Concurrent Users: [1, 5, 10]

Total combinations: 4 × 3 × 3 × 3 × 3 = 324 test runs
```

**Example test scenario:**
```
Test: Bounded Pool (5) with 40 leads, 500ms latency, 5% failure, 5 concurrent users

Expected:
- Each user search: ~25-30s
- 5 concurrent users: 5 × (25-30s) = 125-150s wall-time
- Failed requests: 40 × 0.05 = 2 per user × 5 = 10 total failures
- Quota consumption: 5 users × 44 points = 220 points over ~30s = 7 points/sec (safe)

Measure:
- Actual latency per user (p50, p95)
- Max concurrency observed (should be ≤5)
- Failure isolation (1 failure doesn't cascade)
- Queue depth over time
```

### 6.3 Metrics to Collect

**Per-Request Metrics:**
```python
class RequestTrace:
    name: str              # "text_search_1", "place_details_15"
    start_time: float
    end_time: float
    duration_ms: float
    status: str            # "success", "timeout", "error"
    error_code: Optional[int]  # 429, 500, timeout
    response_size_bytes: int
    queue_wait_ms: float   # time waiting for semaphore
```

**Aggregated Metrics:**
```python
class PipelineMetrics:
    # Latency percentiles
    p50_latency_ms: float
    p95_latency_ms: float
    p99_latency_ms: float
    
    # Concurrency
    max_concurrent_requests: int
    avg_queue_depth: float
    queue_depth_histogram: dict  # {0: 50%, 1: 30%, 2: 15%, 3+: 5%}
    
    # Success/Failure
    total_requests: int
    successful_requests: int
    failed_requests: int
    failure_rate: float
    
    # Quota
    quota_points_used: int
    quota_rate_per_sec: float
    
    # Data Quality
    leads_with_all_fields: int
    leads_missing_email: int
    leads_missing_phone: int
    leads_with_partial_details: int
```

### 6.4 Reporting & Comparison

**Output Format:**

```
Benchmark: Search Performance Under Load
Generated: 2024-12-06
Provider Latency: 500ms | Failure Rate: 5%

Strategy        | Latency (p50/p95) | Max Concurrent | Failures | Quota/sec | Quality
                |                   |                |          |           |
Sequential      | 168s / 180s       | 1              | 2.4%     | 0.3       | 100%
Unbounded       | 14s / 22s         | 40 Google + 15 email | 15.2% | 20.0 ⚠️ | 95%
Bounded-5       | 26s / 32s         | 5 Google + 5 email | 2.1%     | 1.5       | 99.2%
Bounded-8       | 19s / 25s         | 8 Google + 8 email | 2.3%     | 2.2       | 99.1%

Recommendation: Bounded-5 for optimal rate-limit safety
              or Bounded-8 if sub-20s latency requirement is hard
```

---

## 7. Recommended Reliability Improvements

### 7.1 Error Classification Framework

**New error types to distinguish:**

```python
class ErrorClassification(Enum):
    CONFIGURATION = "502"      # Missing API key → 503 not 502
    RATE_LIMITED = "429"       # Too many requests → 429 with Retry-After
    TIMEOUT = "408"            # Timeout (transient) → 408 Request Timeout
    INVALID_INPUT = "400"      # Bad query → 400 Bad Request
    PARTIAL_SUCCESS = "206"    # 206 Partial Content (some leads loaded)
    ZERO_RESULTS = "200"       # 200 OK with count=0 (genuine empty)
    SERVER_ERROR = "502"       # Google/provider 500+ → 502 Bad Gateway
    NETWORK_ERROR = "503"      # Network unreachable → 503 Service Unavailable
```

**New Response Wrapper:**

```json
{
  "status": "partial_success",  // success, partial_success, error
  "count": 32,
  "count_failed": 8,
  "results": [...],
  "errors": [
    {
      "phase": "text_search_variant_3",
      "code": "TIMEOUT",
      "message": "Query variant timed out after 20s",
      "retryable": true
    },
    {
      "phase": "place_details",
      "place_id": "ChIJ...",
      "code": "HTTP_403",
      "message": "Google Places API key may be invalid",
      "retryable": false
    },
    {
      "phase": "email_scraping",
      "place_id": "ChIJ...",
      "code": "TIMEOUT",
      "message": "Email scraping exceeded 30s budget",
      "retryable": true
    }
  ],
  "metadata": {
    "total_latency_ms": 28000,
    "phase_timing": {
      "text_search": 8000,
      "place_details": 16000,
      "email_scraping": 30000
    },
    "concurrency_actual": 5,
    "quota_consumed": 44,
    "rate_limited_at": null
  }
}
```

### 7.2 Frontend UI Changes

**Current:** No error signal when `count === 0`

**Improved:**
```tsx
{data.status === "partial_success" && (
  <Alert variant="warning">
    <AlertTriangle />
    <AlertTitle>Partial results loaded</AlertTitle>
    <AlertDescription>
      Loaded {data.count} leads but {data.count_failed} failed to load completely.
      {data.errors.some(e => e.retryable) && " Try searching again."}
    </AlertDescription>
  </Alert>
)}

{data.count === 0 && data.status === "error" && (
  <Alert variant="destructive">
    <AlertTriangle />
    <AlertTitle>Search failed</AlertTitle>
    <AlertDescription>
      {data.errors[0]?.message || "Could not complete search. Please try again."}
    </AlertDescription>
  </Alert>
)}

{data.count === 0 && data.status === "success" && (
  <Alert>
    <Info />
    <AlertTitle>No results</AlertTitle>
    <AlertDescription>
      No businesses found for "{industry}" in "{location}". Try a different location or industry.
    </AlertDescription>
  </Alert>
)}
```

### 7.3 Retry Strategy

**For retryable errors, implement exponential backoff:**

```python
async def search_with_retry(industry, location, limit=40, max_retries=2):
    for attempt in range(max_retries + 1):
        try:
            return await search_businesses(industry, location, limit)
        except Exception as e:
            if not is_retryable(e):
                raise
            if attempt < max_retries:
                wait_ms = 100 * (2 ** attempt)  # 100ms, 200ms, 400ms
                await asyncio.sleep(wait_ms / 1000)
                logger.info(f"Retrying search (attempt {attempt+2}/{max_retries+1})")
            else:
                raise

def is_retryable(error: Exception) -> bool:
    """Determine if error should be retried."""
    if isinstance(error, asyncio.TimeoutError):
        return True
    if isinstance(error, httpx.TimeoutException):
        return True
    if hasattr(error, 'status_code'):
        # 429 (rate limited), 503 (service unavailable), 502 (bad gateway)
        return error.status_code in {429, 502, 503}
    return False
```

### 7.4 Per-Provider Circuit Breaker

**To avoid hammering rate-limited provider:**

```python
class CircuitBreaker:
    def __init__(self, failure_threshold=5, recovery_timeout_sec=60):
        self.failure_count = 0
        self.last_failure_time = None
        self.state = "closed"  # closed, open, half-open
        
    async def call(self, func, *args, **kwargs):
        if self.state == "open":
            if time.time() - self.last_failure_time > self.recovery_timeout_sec:
                self.state = "half-open"
                self.failure_count = 0
            else:
                raise RuntimeError("Service temporarily unavailable (circuit open)")
        
        try:
            result = await func(*args, **kwargs)
            self.failure_count = 0
            self.state = "closed"
            return result
        except Exception as e:
            self.failure_count += 1
            self.last_failure_time = time.time()
            if self.failure_count >= self.failure_threshold:
                self.state = "open"
                logger.warning(f"Circuit opened after {self.failure_count} failures")
            raise

# Usage
google_places_breaker = CircuitBreaker(failure_threshold=5)

async def text_search(...):
    return await google_places_breaker.call(_single_text_search, ...)
```

---

(Continued in Part 3...)
