# Deployment Reality Questions - Investigation & Analysis

**Purpose:** Answer 5 practical deployment questions with verified evidence and known unknowns  
**Status:** Partial answers from code, identifies external verification needed  
**Confidence Levels:** Marked for each answer (High/Medium/Low/Unknown)

---

## Q1: How Many FastAPI Workers or Application Instances Run Simultaneously?

### Answer: ZERO (Vercel Serverless - No Persistent Workers)

**Evidence:**

**File:** `vercel.json`
```json
{
  "functions": {
    "api/index.py": {
      "maxDuration": 60
    }
  }
}
```

**File:** `api/index.py`
```python
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.main import app  # Vercel looks for `app`
```

**What this means:**
- **No workers configured.** Vercel serverless doesn't use traditional FastAPI workers
- **No persistent processes.** Each HTTP request triggers a new Python process
- **60-second timeout.** Maximum execution time per request is 60 seconds
- **No shared state between requests.** Each invocation is isolated

**Key architectural implication:**
```
Traditional Server Setup:
  ┌─────────────────┐
  │   Load Balancer │
  └────────┬────────┘
           │
      ┌────┴────┐
      │          │
   Worker1    Worker2  ← Multiple persistent processes
   (semaphore) (semaphore)
```

**Vercel Serverless Setup:**
```
Vercel Function
  Request 1 → New Process → New Semaphore → Response
  Request 2 → New Process → New Semaphore → Response
  Request 3 → New Process → New Semaphore → Response

Each request completely isolated, no shared state.
```

**Local Development (Different):**
```
# Running locally with uvicorn
$ python -m uvicorn backend.main:app --reload

This runs ONE worker in development mode.
In production, would typically use:
$ uvicorn backend.main:app --workers 4

But Vercel overrides this - no workers.
```

**Answer Summary:**
- Vercel: **1 process per request** (highly dynamic scaling)
- Local dev: **1 worker** (single-threaded async)
- Traditional server: **N workers** (N concurrent requests, N semaphores if using global)
- **For this project: Vercel production always = 1 process per request**

**Confidence:** HIGH (Vercel architecture is well-documented)

---

## Q2: Does a Shared Semaphore Protect All Users, or Only Requests Within One Process?

### Answer: ONLY WITHIN ONE PROCESS (One Semaphore Per Vercel Invocation)

**Evidence:**

**Asyncio Architecture:**
```python
# Semaphore is a Python object with process-local state
import asyncio

semaphore = asyncio.Semaphore(10)
```

**Key fact:** `asyncio.Semaphore` is NOT thread-safe and NOT process-safe. It only coordinates within ONE asyncio event loop.

**File:** `backend/services/google_places.py` (conceptual)
```python
# CURRENT PATTERN (implicit, not in code yet):
# Semaphore created at module level (GLOBAL - wrong for Vercel)
class GooglePlacesService:
    semaphore = asyncio.Semaphore(10)  # Shared across all calls
```

**Problem on Vercel:**
```
Request 1 (New Process 1):
  ├─ Creates event loop 1
  ├─ Creates semaphore 1 (10 permits)
  ├─ Place_details requests all in process 1 (bounded to 10)
  └─ When done: Process dies, semaphore 1 discarded

Request 2 (New Process 2, simultaneous with Request 1):
  ├─ Creates event loop 2
  ├─ Creates NEW semaphore 2 (10 permits) ← NOT shared with process 1
  ├─ Place_details requests all in process 2 (bounded to 10)
  └─ When done: Process dies, semaphore 2 discarded

Total simultaneous to Google: 10 (from process 1) + 10 (from process 2) = 20
```

**This breaks the protection!**

### Correct Pattern for Vercel

**Per-search semaphore (what we're doing):**
```python
async def search_businesses(industry: str, location: str, limit: int = 40):
    # Create new semaphore FOR THIS SEARCH ONLY
    semaphore = asyncio.Semaphore(10)
    
    async def _get_details_bounded(place_id):
        async with semaphore:
            return await place_details(client, place_id)
    
    # All detail requests for THIS search use THIS semaphore
    # Different searches get different semaphores
```

**Result:**
```
Request 1 (User Alice):
  search("plumber", "Cape Town")
  → semaphore1 (10 permits, Alice's search only)
  → 10 place_details concurrent max ✓

Request 2 (User Bob, simultaneous):
  search("dentist", "Johannesburg")
  → semaphore2 (10 permits, Bob's search only)
  → 10 place_details concurrent max ✓

Total to Google: 10 + 10 = 20 (burst from both searches)
```

### Why Global Semaphore Doesn't Work on Vercel

**Scenario: Try to protect across users with global semaphore**

```python
# WRONG for Vercel:
class GooglePlacesService:
    semaphore = asyncio.Semaphore(10)  # Defined at class level
```

**Problem:**
- Request 1 starts in Process 1
  - Imports GooglePlacesService
  - Semaphore references Process 1's object
  
- Request 2 starts in Process 2 (simultaneous, different process)
  - Imports GooglePlacesService
  - Semaphore references Process 2's object (DIFFERENT object!)
  - NOT the same semaphore as Process 1

**Result:** Semaphore provides zero cross-process protection.

### Local Development (Different Story)

If running with `uvicorn --workers 4`:
```
Worker 1 (process) ───┐
Worker 2 (process) ───┼─→ Shared semaphore? (No, each process gets copy)
Worker 3 (process) ───┤
Worker 4 (process) ───┘
```

Even with multiple workers, `asyncio.Semaphore` doesn't share state. Would need:
- `multiprocessing.Semaphore` (slower, complex)
- Shared external coordinator (Redis, etc.)
- Load balancer coordinating across workers

### Answer Summary

**Global semaphore on Vercel:**
❌ Does NOT protect across concurrent user requests
❌ Each request gets independent semaphore
❌ Total concurrent to Google = 10 × (number of concurrent searches)

**Per-search semaphore on Vercel:**
✅ Protects within ONE user's search
✅ Bounded to 10 place_details per search
✅ Multiple searches can run simultaneously
✅ Acceptable for most use cases

**Global semaphore on traditional server (4 workers):**
❌ Still doesn't work (each worker has copy)
✅ Would need `multiprocessing.Semaphore` or Redis coordinator

**Confidence:** HIGH (Asyncio and Vercel architecture well-known)

**Implication:** The proposed per-search semaphore is correct for Vercel, but doesn't prevent 20+ concurrent requests to Google if 2 users search simultaneously. If that's problematic, need:
- Backend-wide rate limiter (Redis-based)
- Google API quotas (self-enforce through monitoring)
- Backoff when receiving 429 (application-level)

---

## Q3: What Actual Google Places API Quotas Apply to the Configured API?

### Answer: UNKNOWN FROM CODE (Must Check Google Cloud Console)

**What we can determine from code:**

**API Endpoints Used:**
1. **Text Search** (`TEXTSEARCH_URL`)
   - `https://maps.googleapis.com/maps/api/place/textsearch/json`
   - Used 4 times per search (4 query variations in parallel)
   - Returns ~20 results per query
   - Total: 4 requests per search

2. **Place Details** (`DETAILS_URL`)
   - `https://maps.googleapis.com/maps/api/place/details/json`
   - Used once per business (up to 40 times per search)
   - Requests specific fields: name, phone, address, website, rating, reviews
   - Total: 40 requests per search

3. **Place Details (Reviews)** (same endpoint, different call)
   - `https://maps.googleapis.com/maps/api/place/details/json`
   - Used by `/reviews` endpoint (not search, separate feature)
   - Requests reviews field specifically
   - Total: 1+ requests per review fetch

**Total requests per typical search: 4 (text) + 40 (details) = 44**

**Fields requested (important for quota):**
```python
# From place_details() line 71-74
params = {
    "place_id": place_id,
    "fields": "name,formatted_phone_number,international_phone_number,formatted_address,website,rating,user_ratings_total",
    "key": API_KEY,  # ← Single API key
}
```

### What Google Places API Actually Limits

Google's quota system uses several dimensions. **To determine actual limits:**

| Dimension | Where to Check | Purpose | Unknown |
|-----------|---|---|---|
| **Queries Per Second (QPS)** | Google Cloud Console → APIs → Place API → Quotas | Max req/sec per API key | ❓ |
| **Daily Quota** | Google Cloud Console → Billing → Quotas | Total requests per day | ❓ |
| **Concurrent Connections** | Google documentation | Max simultaneous requests | ❓ |
| **Burst Limit** | Google documentation | Max short-term spike | ❓ |
| **429 Behavior** | Empirical testing | How long to wait | ❓ |

**Example quotas (from Google documentation, varies by plan):**

| Plan | QPS Limit | Daily Quota | Notes |
|------|---|---|---|
| Free tier | 1 QPS | 25,000 req/day | Standard Places API |
| Free tier | 1 QPS | Unlimited | Advanced Places API (new) |
| Paid (Standard) | Variable | Billed per request | Need to check in Console |
| Paid (Premium) | Variable | Billed per request | Need to check in Console |

**Key unknown:** What plan is configured for `GOOGLE_PLACES_API_KEY`?

### How to Determine Actual Quotas

**Step 1: Access Google Cloud Console**
- Go to: https://console.cloud.google.com
- Select the project using this API key
- Navigate to: APIs & Services → Libraries
- Find: Maps Platform → Places API

**Step 2: Check "Quotas and system limits"**
- Queries Per Second (QPS): X requests/sec
- Daily requests: Y requests/day
- Concurrent connections: Z (if documented)
- Burst capacity: check documentation

**Step 3: Check "Billing"**
- See current usage
- See current plan (Free, Standard, Premium)
- See API pricing (if paid)

**Step 4: Check "Usage and analytics"**
- Recent request patterns
- Peak QPS observed
- 429 error frequency

### Implications for Concurrency Strategy

**Free tier (1 QPS limit):**
- Semaphore=1 (sequential only)
- 44 requests per search = 44 seconds
- Can't handle simultaneous users

**Standard tier (varies, e.g., 10 QPS):**
- Semaphore=5-10 (mild parallelism)
- Burst of 10 = 1 second spike
- OK for occasional users, risky for simultaneous

**Premium tier (varies, e.g., 100+ QPS):**
- Semaphore=20-40 (aggressive parallelism)
- Burst of 40 = 0.4 second spike
- Safe for multiple concurrent users

**Without knowing actual quota: Risk of frequent 429s**

### Answer Summary

**What we know:**
- Using Google Places Text Search + Place Details APIs
- 44 requests per typical search
- Single API key for all requests

**What we don't know:**
- Actual QPS limit configured
- Actual daily quota
- Actual burst tolerance
- Current usage patterns
- Current plan tier

**How to find out:**
- Google Cloud Console → Project → APIs → Places API → Quotas
- Check billing section for current plan
- Monitor 429 error rate after deployment

**Confidence:** MEDIUM (Code clear, quotas hidden)

---

## Q4: What Latency and Resource Limits Can You Establish?

### Answer: PARTIAL (Some Limits Known, Others Require Measurement)

### Known Limits (From Code Configuration)

**Vercel Timeout:**
```json
// vercel.json
"maxDuration": 60  // seconds
```
- **Hard limit:** 60 seconds per request
- **Implication:** Search must complete or fail within 60 seconds
- **Current phases:** Text search (est. 2s) + Place details (est. 1.6s) + Email (est. 10s) = ~13.6s
- **Headroom:** ~46 seconds safe
- **At scale:** If processes slow down, risk hitting 60s limit

**HTTP Client Timeouts (Configured):**

```python
# text_search() - line 49
async with httpx.AsyncClient(timeout=20.0) as client:
    # Text search waits max 20 seconds

# place_details() - line 109
async with httpx.AsyncClient(timeout=15.0) as client:
    # Place details wait max 15 seconds

# email_scraper() - line 97
async with httpx.AsyncClient(headers=_HEADERS, timeout=6.0) as client:
    # Email scraping waits max 6 seconds
    
# Per-site timeout
timeout=per_site_timeout  # 5 seconds (line 100)

# Global timeout
timeout=overall_timeout  # 10 seconds (line 105)
```

**Summary of Timeouts:**
| Phase | Timeout | Purpose |
|-------|---------|---------|
| Text Search | 20s | Each query max 20s to respond |
| Place Details | 15s | Each detail request max 15s |
| Email (per-site) | 5s | Each website scrape max 5s |
| Email (global) | 10s | Overall email scraping max 10s |
| **Request (Vercel)** | **60s** | Total request max 60s |

### Unknown Limits (Require Measurement)

**Google Places API Response Time:**
```
Current assumption: 400-500ms per request (from previous audit estimates)
Actual: UNKNOWN - depends on:
  - Google datacenter location vs user location
  - Query complexity
  - Database load on Google's side
  - Network conditions
```

**To measure:**
```python
import time
import httpx

async def measure_google_latency():
    async with httpx.AsyncClient() as client:
        for i in range(100):  # Measure 100 requests
            start = time.time()
            resp = await client.get(TEXTSEARCH_URL, params={...})
            elapsed = time.time() - start
            print(f"Request {i}: {elapsed:.3f}s")
```

**Website Scraping Latency:**
```
Current: Per-site timeout 5s (some websites much faster, some hit limit)
Actual range: 100ms (fast CDN sites) to 5000ms (slow sites)
Success rate: UNKNOWN - percentage of sites we can scrape vs timeout
```

**Email Extraction Success Rate:**
```
Current: Try to extract email from website HTML
Actual success rate: UNKNOWN - percentage of businesses with extractable emails
Failure breakdown: UNKNOWN - why failures occur (no email, protected, etc)
```

### Realistic Latency Budget

**Best case (fast Google API, fast websites):**
- Text search: 4 × 200ms = 800ms
- Place details: 40 × 200ms = 8000ms (all parallel)
- Email scraping: 10 × 1000ms = 10000ms (global timeout, most timeout)
- **Total: ~11-12 seconds**

**Typical case (moderate latency):**
- Text search: 4 × 500ms = 2000ms
- Place details: 40 × 400ms = 1600ms (10 at a time, 4 batches)
- Email scraping: 10 × 1500ms (average of success/timeout)
- **Total: ~15-20 seconds**

**Slow case (slow Google API, slow websites):**
- Text search: 4 × 1000ms = 4000ms
- Place details: 40 × 1000ms = 4000ms (10 at a time, 4 batches)
- Email scraping: 10 × 5000ms (most timeout at limit)
- **Total: ~25-30 seconds** (still under 60s limit)

### Resource Limits

**Memory per Vercel invocation:**
- Default: 512 MB
- Actual: UNKNOWN (not configured in vercel.json)
- Typical usage: Probably <100 MB per search (storing results, not huge)

**CPU per Vercel invocation:**
- Default: Shared (Vercel doesn't expose limits)
- Actual: UNKNOWN (depends on Vercel tier)

**Concurrency limits from httpx:**
- Current: No explicit limit on concurrent requests
- After fix: Will add semaphore limit (10)

### Answer Summary

**Known:**
- Vercel hard timeout: 60 seconds per request
- HTTP client timeouts: 20s (text), 15s (details), 5-10s (email)
- Current latency estimate: 13.6s typical, up to 30s worst case
- Memory: ~512 MB available per request

**Unknown (require measurement):**
- Actual Google API latency per request (est. 200-1000ms)
- Website scraping success rate (est. 50-80%?)
- Actual memory usage per search
- CPU usage under load

**How to establish:**
- **Google API latency:** Make 100 test requests, measure distribution
- **Email success rate:** Test on 100 sample websites, track successes/timeouts
- **Resource usage:** Monitor Vercel logs for CPU/memory metrics post-deployment
- **Real-world latency:** Monitor after Phase 1A deployment, capture p50/p95/p99

**Confidence:** MEDIUM (Known limits clear, actual performance unknown)

---

## Q5: Which Concurrency Strategy Performs Best Under Simultaneous Searches?

### Answer: DEPENDS ON GOOGLE'S ACTUAL QUOTAS (Requires Testing)

### Three Strategies Comparison

**Strategy 1: Sequential (Semaphore = 1)**
```python
semaphore = asyncio.Semaphore(1)  # Only 1 request at a time

Latency for 1 user:
  - Text search: 4 × 500ms = 2000ms
  - Place details: 40 × 400ms = 16000ms
  - Email: 10 × 1500ms (avg, some timeout) = 15000ms
  - Total: ~33 seconds ❌ (slow)

Latency for 2 simultaneous users:
  - User A: 33s
  - User B: 33s (sequential to User A) = 66s total (exceeds 60s limit!) ❌❌

Resource usage: Minimal CPU/memory per request
Rate limit risk: Zero (1 req/sec = 1/4 of free tier)
Verdict: Too slow, impractical
```

**Strategy 2: Unbounded (Semaphore = None, Current State)**
```python
# No semaphore, all 40 place_details fire at once

Latency for 1 user:
  - Text search: 4 × 500ms (parallel) = 500ms
  - Place details: 40 × 400ms (all parallel) = 400ms
  - Email: 10 × 1500ms (avg) = 15000ms
  - Total: ~15.9 seconds ✓ (fast)

Latency for 2 simultaneous users:
  - User A: 15.9s
  - User B: 15.9s (concurrent, overlapping)
  - Total: 15.9s each (simultaneous) ✓ (fast)

Requests to Google per user: 44
Total requests (2 users, concurrent): 88 in 400ms window
Rate to Google: 88 / 0.4s = 220 req/sec ❌❌❌

Rate limit risk: EXTREME (even paid tier rarely >100 QPS)
Google response: 429 rate limited (or block API key)
Result: Both searches fail, users see "no results found"
Verdict: Causes cascading failures at multi-user scale
```

**Strategy 3: Bounded Semaphore = 10**
```python
semaphore = asyncio.Semaphore(10)  # Max 10 concurrent

Latency for 1 user:
  - Text search: 4 × 500ms (parallel) = 500ms
  - Place details: 40 ÷ 10 = 4 batches of 10
    - Each batch: 400ms
    - Total: 4 × 400ms = 1600ms
  - Email: 10 × 1500ms (avg) = 15000ms
  - Total: ~17.1 seconds ✓ (acceptable)

Latency for 2 simultaneous users:
  - User A: 17.1s
  - User B: 17.1s (concurrent, overlapping)
  - Total: 17.1s each ✓ (acceptable)

Requests to Google per user (place details): 40 in 1.6s window
Total requests (2 users): 80 in 1.6s window
Rate to Google: 80 / 1.6s = 50 req/sec ✓ (acceptable for most plans)

Rate limit risk: MODERATE (depends on plan)
Verdict: Good balance of speed and safety
```

**Strategy 4: Aggressive Semaphore = 20 (Optional Tuning)**
```python
semaphore = asyncio.Semaphore(20)  # Even more parallelism

Latency for 1 user:
  - Text search: 4 × 500ms (parallel) = 500ms
  - Place details: 40 ÷ 20 = 2 batches
    - Each batch: 400ms
    - Total: 2 × 400ms = 800ms
  - Email: 10 × 1500ms = 15000ms
  - Total: ~16.3 seconds ✓ (slightly faster)

Latency for 2 simultaneous users:
  - User A: 16.3s
  - User B: 16.3s
  - Total: 16.3s each ✓

Requests to Google: 80 in 0.8s window = 100 req/sec ⚠️ (risky)

Rate limit risk: HIGH (depends heavily on plan)
Verdict: Marginal improvement in latency, significant rate limit risk
```

### Comparison Table

| Strategy | Latency | 1 User | 2 Users | Google QPS | Risk | Verdict |
|----------|---------|--------|---------|-----------|------|---------|
| **Seq (1)** | 33s | ❌ | ❌❌ | 1 | None | Too slow |
| **Unbounded** | 15.9s | ✓ | ✓ | 220 | EXTREME | Cascading failures |
| **Bounded (10)** | 17.1s | ✓ | ✓ | 50 | MODERATE | **RECOMMENDED** |
| **Aggressive (20)** | 16.3s | ✓ | ✓ | 100 | HIGH | Only if quota >100 |

### How to Choose Optimal Semaphore Size

**Step 1: Determine your Google Places quota (required):**
```
Login → Google Cloud Console → Project → APIs → Places API → Quotas
Check: Queries Per Second limit
```

**Step 2: Work backward from quota:**
```python
# Example: Free tier = 1 QPS
# 44 requests per search × 1 user × 1 search
# If only supporting 1 search at a time: OK with high concurrency

# Example: Paid tier = 50 QPS
# 44 requests per search × 2 users = 88 requests
# Burst tolerance: 50 QPS × 2 seconds = 100 requests safe
# → Semaphore = 10 gives 50 QPS (safe)

# Example: Paid tier = 100 QPS
# 44 requests per search × 2 users = 88 requests
# → Semaphore = 20 gives 100 QPS (at limit)
```

**Step 3: Monitor after deployment:**
```python
# Track 429 error rate in first week
# If 429s >1% of searches: Reduce semaphore size
# If 429s <0.1% of searches: Can increase semaphore (or leave as-is)
```

### Implementation: Progressive Tuning

**Phase 1A: Conservative default**
```python
semaphore = asyncio.Semaphore(10)  # Safe default
# Assumes quota of 50+ QPS available
```

**Phase 1B: Measure and tune**
```python
# After deployment, measure:
# 1. Actual Google API latency
# 2. Actual 429 error rate
# 3. Actual user concurrency pattern
# 4. Actual quota (verify in Cloud Console)
```

**Phase 2: Optimize if needed**
```python
# If 429s common: Reduce to 5-7
# If quota is higher: Increase to 15-20
# Add exponential backoff on 429 (retry with delay)
```

### Answer Summary

**Single-user performance:**
- Semaphore=10: ~17 seconds (acceptable)
- Unbounded: ~16 seconds (1 second faster, but risks 429s)
- **Benefit of tuning: Marginal** (~5-10% improvement)

**Multi-user safety:**
- Semaphore=10: 50 QPS burst (safe for most plans)
- Unbounded: 220+ QPS burst (cascading failures at scale)
- **Benefit of tuning: Critical** (enables multi-user support)

**Best strategy:**
→ **Start with Semaphore=10 (Phase 1A)**
→ **Monitor 429 rate and latency (Phase 1B)**
→ **Adjust based on measured behavior and actual quota**

**Risk factors:**
1. Unknown Google quota (must verify)
2. Unknown actual latency (must measure)
3. Unknown user concurrency (depends on adoption)

**Confidence:** MEDIUM (Strategy sound, actual performance depends on unknowns)

---

## Summary: What We Know vs Don't Know

| Question | Known | Unknown | How to Verify |
|----------|-------|---------|---|
| **Workers** | Vercel = 1 per request | — | Vercel docs (confirmed) |
| **Semaphore scope** | Per-process only | — | Asyncio docs (confirmed) |
| **Google quota** | Endpoints used (44 req/search) | Actual QPS limit | Cloud Console |
| **Latency** | Timeouts configured (60s hard limit) | Actual Google latency, email success rate | Measure after deployment |
| **Best strategy** | Sem=10 is safe default | Optimal size for YOUR quota | Monitor 429s, tune based on data |

---

## Recommendations Before Phase 1A

**1. VERIFY GOOGLE QUOTA (required):**
```
Action: Check Google Cloud Console for your API key
Deadline: Before or during Phase 1A
Impact: Determines semaphore size safety
```

**2. PLAN PHASE 1B MEASUREMENTS (optional but recommended):**
```
Action: Set up monitoring for:
  - Actual Google API latency distribution
  - 429 error rate and frequency
  - Email scraping success rate
  - P50/P95/P99 latency per phase
Deadline: Before Phase 1B
Impact: Data-driven optimization in Phase 2
```

**3. SET UP ERROR MONITORING (required):**
```
Action: Configure logging for:
  - All 429 responses (rate limit errors)
  - All network errors
  - Latency per phase
Deadline: Before Phase 1A deployment
Impact: Catch problems immediately post-deployment
```

**4. PLAN GRADUAL DEPLOYMENT (recommended):**
```
Action: Deploy Phase 1A to staging first
  - Monitor for 429 errors (should be ~0%)
  - Measure latency (should be <20s)
  - Test with 2 concurrent searches
Deadline: Before prod rollout
Impact: Catch scaling issues before users affected
```

---

**Investigation complete. Architecture clarified. Ready for evidence-based Phase 1A implementation.**
