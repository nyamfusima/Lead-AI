# AutoReach Request Flow Architecture

## Current Architecture (Problem State)

```
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React)                             │
│  Search Form → "plumber" + "Cape Town" → HTTP POST /api/search  │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│          BACKEND (FastAPI) - routes/search.py                    │
│  ✗ No error classification                                       │
│  ✗ Returns 502 for zero results (WRONG!)                        │
│  ✗ No partial result handling                                   │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│      SEARCH SERVICE (services/search.py)                         │
│  1. Text Search (4 variants, unbounded parallel)                │
│     ├─ text_search("plumber in Cape Town")                      │
│     ├─ text_search("plumber Cape Town")                         │
│     ├─ text_search("plumbers Cape Town")                        │
│     └─ text_search("plumbing Cape Town")                        │
│                                                                  │
│  2. Collect place_ids from text_search results                  │
│     └─ ~40 place_ids collected                                  │
│                                                                  │
│  3. Fetch Place Details (40 requests, ✗ UNBOUNDED!)            │
│     └─ All 40 start simultaneously (RATE LIMIT RISK!)          │
│                                                                  │
│  4. Enrich with Email (via web scraping)                        │
│     └─ All 40 start, killed at 10s (UNFAIR!)                   │
│                                                                  │
│  ✗ Single failure cascades (no return_exceptions=True)         │
│  ✗ No circuit breaker or retry logic                           │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
         ┌─────────────────────────────────────────┐
         │  Google Places API                      │
         │  - Text Search: 60 req/min limit        │
         │  - Place Details: 60 req/min limit      │
         │  - Quota points: 1 per text, 1 per detail
         │                                         │
         │  ✗ Current: 40 reqs/sec (40x over limit!)
         └─────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│          RESPONSE (HTTP)                                         │
│  Problem:                                                        │
│  - Zero results → HTTP 502 ✗ WRONG (looks like error)         │
│  - 1 of 40 details fails → HTTP 502 ✗ (should be 206 partial) │
│  - No error details in response                                │
│  - No "which phase failed" information                         │
│  - No latency/metadata                                         │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React)                             │
│  Receives HTTP 502 → Shows "Search failed"                      │
│  ✗ User can't tell if it's an error or genuinely zero results  │
│  ✗ No "try again" button for retryable errors                  │
│  ✗ User loses leads, loses trust                               │
└─────────────────────────────────────────────────────────────────┘
```

## Recommended Architecture (Fixed State)

```
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React)                             │
│  Search Form → "plumber" + "Cape Town" → HTTP POST /api/search  │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│          BACKEND (FastAPI) - routes/search.py                    │
│  ✓ Error classification: map exceptions to status codes         │
│  ✓ Return correct HTTP status (200/206/4xx/5xx)               │
│  ✓ Partial result handling                                      │
│  ✓ Detailed error response with error details                 │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│      SEARCH SERVICE (services/search.py)                         │
│  1. Text Search (4 variants, semaphore=2 bounded)              │
│     ├─ text_search("plumber in Cape Town") [slot 1]           │
│     ├─ text_search("plumber Cape Town") [slot 2]              │
│     ├─ text_search("plumbers Cape Town") [waits for slot]     │
│     └─ text_search("plumbing Cape Town") [waits for slot]     │
│     ✓ Staggered: 2s + 2s + 2s + 2s = ~8s (smooth!)           │
│                                                                  │
│  2. Collect place_ids from text_search results                  │
│     └─ ~40 place_ids collected                                  │
│                                                                  │
│  3. Fetch Place Details (40 requests, ✓ semaphore=5 bounded)   │
│     └─ Max 5 concurrent at a time (safe rate limit!)           │
│     ├─ Batch 1: places 1-5 [~2s]                             │
│     ├─ Batch 2: places 6-10 [~2s]                            │
│     ├─ Batch 3: places 11-15 [~2s]                           │
│     ├─ Batch 4: places 16-20 [~2s]                           │
│     ├─ Batch 5: places 21-25 [~2s]                           │
│     ├─ Batch 6: places 26-30 [~2s]                           │
│     ├─ Batch 7: places 31-35 [~2s]                           │
│     └─ Batch 8: places 36-40 [~2s]                           │
│     ✓ Total: ~16s, max 5 concurrent, rate safe!              │
│                                                                  │
│  4. Enrich with Email (via web scraping)                        │
│     └─ Max 5 concurrent, per-site timeout 3s, 30s budget      │
│     ✓ Graceful degradation if site slow                        │
│                                                                  │
│  5. Partial Result Handling                                     │
│     ├─ Success: collect successful details                     │
│     └─ Failure: collect error details (place_id, reason, retryable)
│                                                                  │
│  ✓ return_exceptions=True in asyncio.gather()                 │
│  ✓ Circuit breaker prevents hammering rate-limited provider    │
│  ✓ Exponential backoff on transient errors                     │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
         ┌─────────────────────────────────────────┐
         │  Google Places API                      │
         │  - Text Search: 60 req/min limit        │
         │  - Place Details: 60 req/min limit      │
         │  - Quota points: 1 per text, 1 per detail
         │                                         │
         │  ✓ Current: 1.5-2 req/sec (safe!)      │
         │  ✓ Smooth consumption vs spiky bursts  │
         │  ✓ Supports 10+ concurrent users       │
         └─────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│          RESPONSE (HTTP) - ErrorResponse wrapper                 │
│                                                                  │
│  On Success (zero results):                                     │
│  {                                                              │
│    "status": "success",           ✓ Clear signal               │
│    "http_status": 200,            ✓ Not 502!                  │
│    "count": 0,                    ✓ Zero is legitimate        │
│    "results": [],                                              │
│    "errors": [],                  ✓ No errors                 │
│    "metadata": { ... }            ✓ Transparency              │
│  }                                                              │
│                                                                  │
│  On Partial Success (1 of 40 fails):                           │
│  {                                                              │
│    "status": "partial_success",   ✓ Clear signal              │
│    "http_status": 206,            ✓ HTTP 206 Partial Content │
│    "count": 39,                   ✓ Show what worked         │
│    "count_failed": 1,             ✓ Show what failed         │
│    "results": [39 leads],         ✓ Return partial data      │
│    "errors": [{                                               │
│      "phase": "place_details",    ✓ Where it failed         │
│      "place_id": "ChIJ...",       ✓ Which item failed       │
│      "code": "TIMEOUT",           ✓ Why it failed           │
│      "retryable": true            ✓ Can retry?              │
│    }],                                                         │
│    "metadata": { ... }            ✓ Transparency             │
│  }                                                              │
│                                                                  │
│  On Error (API unavailable):                                    │
│  {                                                              │
│    "status": "error",             ✓ Explicit error          │
│    "http_status": 502,            ✓ Appropriate code        │
│    "count": 0,                                                │
│    "results": [],                                             │
│    "errors": [{                                               │
│      "phase": "text_search",      ✓ Where it failed         │
│      "code": "HTTP_503",          ✓ Why (Google down)       │
│      "message": "Google API temporarily unavailable",        │
│      "retryable": true            ✓ Should retry           │
│    }]                                                          │
│  }                                                              │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                     FRONTEND (React)                             │
│  Receives HTTP 200 (zero results):                              │
│    → Shows "No results found for plumbers in Cape Town"        │
│    → Suggests different search                                 │
│    → User understands it was a valid search, just no results  │
│                                                                  │
│  Receives HTTP 206 (partial success):                           │
│    → Shows "32 leads loaded, 8 incomplete"                     │
│    → Displays all 32 usable leads                             │
│    → Shows note about incomplete results                       │
│    → User gets value instead of losing everything              │
│                                                                  │
│  Receives HTTP 408/429/502 (retryable):                        │
│    → Shows "Searching..." + auto-retry                        │
│    → User never sees error (handled transparently)             │
│    → If retry fails: "Search timed out. Try again?"           │
│    → User can manually retry with one click                    │
│                                                                  │
│  Result: Clear communication, user trust, partial results      │
└─────────────────────────────────────────────────────────────────┘
```

## Concurrency Comparison

### Before (Unbounded) - BREAKS AT 2 USERS
```
User 1: Text Search (4 async) → Place Details (40 async) → Email (10 async)
User 2: Text Search (4 async) → Place Details (40 async) → Email (10 async)
        └─────────────────────────────────────────────────┘
                    = 80+ CONCURRENT TO GOOGLE
                    → 429 Rate Limit
                    → Both searches fail
                    → Service unusable
```

### After (Bounded-5) - SAFE FOR 10+ USERS
```
User 1: Text Search (2@a time, 4 total) → Place Details (5@a time, 40 total) → Email (5@a time, 40 total)
User 2: Text Search (2@a time, 4 total) → Place Details (5@a time, 40 total) → Email (5@a time, 40 total)
...
User 10: Text Search (2@a time, 4 total) → Place Details (5@a time, 40 total) → Email (5@a time, 40 total)
         └──────────────────────────────────────────────────┘
              Max 5 concurrent to Google at any time
              → 1.5-2 req/sec sustained
              → Safe rate limit
              → All searches succeed
              → Service scales to 10+ users
```

## Latency Waterfall

### Before (14s) vs After (24-28s)

```
BEFORE (Unbounded - too risky):
├─ Text Search (4 parallel, 500ms each): 500ms
├─ Place Details (40 parallel, 400ms each): 400ms
├─ Email Scraping (10 parallel, 500ms each): 500ms
├─ Merge & format: 100ms
└─ TOTAL: ~1.5s (ideal) but...
   Problem: Rate limits kick in → 502 error!

AFTER (Bounded-5 - safe & reliable):
├─ Text Search (2 at a time, 4 total): 2s + 2s = 4s
├─ Place Details (5 at a time, 40 total): 2s × 8 batches = 16s
├─ Email Scraping (5 at a time, 40 total): 2s × 8 batches = 16s
│  (overlaps with place details, so not additive)
├─ Merge & format: 100ms
└─ TOTAL: ~24-28s (predictable, reliable, no rate limits!)

Trade-off: +10-14 seconds for safety and reliability
           → Worth it for multi-user SaaS!
```

## Error Response Decision Tree

```
START: Search completes

│
├─ No exceptions?
│  │
│  ├─ Results > 0?
│  │  └─ HTTP 200 ✓ Success
│  │
│  └─ Results == 0?
│     └─ HTTP 200 ✓ Success (zero results, not error!)
│
└─ Exceptions occurred?
   │
   ├─ All exceptions (40 for 40 places)?
   │  └─ HTTP 502 ✗ Error (complete failure)
   │
   └─ Some exceptions (e.g., 1 of 40)?
      │
      ├─ Collected partial results?
      │  └─ HTTP 206 ✓ Partial Success (39/40 leads)
      │
      └─ No results despite some success?
         └─ HTTP 500 ✗ Error (unexpected)
```

---

## Key Metrics Comparison Table

| Metric | Before | After | Change |
|--------|--------|-------|--------|
| Concurrent requests to Google | 40+ | 5 | 8x safer |
| Requests per second to Google | 20-40 | 1.5-2 | 20x safer |
| Latency (40 leads, 1 user) | 14s | 24-28s | +10s |
| Max concurrent users safe | 1-2 | 10+ | 5-10x more users |
| Zero-result HTTP status | 502 (wrong) | 200 (right) | Correct |
| Partial failures (1 of 40) | 0 leads shown | 39 leads shown | Much better |
| Email enrichment success | ~90% | ~95% | +5% |
| Rate limit incidents | Frequent | Rare | 100x fewer |

---

**Reference:** See PERFORMANCE_AUDIT_PART2.md §5 for detailed strategy comparison
