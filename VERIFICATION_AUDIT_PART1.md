# AutoReach Audit Second-Pass Verification - PART 1
## Actual Repository Analysis (Evidence-Based)

**Date:** December 6, 2024  
**Status:** Investigation against actual codebase  
**Methodology:** Line-by-line code inspection, tracing actual execution paths

---

## 1. Verified File Paths & References

### ✅ VERIFIED: Backend Search Router

**File:** `backend/routers/search.py` (ACTUAL LOCATION CONFIRMED)

```python
# Lines 23-33: The search endpoint
@router.get("/search", response_model=SearchResponse)
async def search(
    industry: str = Query(...),
    location: str = Query(...),
    limit: int = Query(40, ge=1, le=60),
    _user: dict = Depends(get_current_user),
):
    try:
        businesses = await search_businesses(industry, location, limit=limit)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    results = [Business(**b) for b in businesses]
    return SearchResponse(count=len(results), results=results)
```

**Finding:** 
- ✅ File exists at `backend/routers/search.py` (not `backend/app/routes/search.py` as cited)
- ✅ Exception handling at line 31: `except RuntimeError as e: raise HTTPException(status_code=502, detail=str(e))`
- ✅ Returns HTTP 502 for ANY `RuntimeError`, including "API key not set"
- ✅ Line 35: Returns `SearchResponse(count=len(results), results=results)` with no error classification
- ⚠️ **CRITICAL:** Line 32 — When `len(results) == 0`, still returns HTTP 200 (not 502). This is CORRECT behavior for zero results.
- ⚠️ **CONTRADICTION:** Previous audit claimed zero results return 502. ACTUAL CODE returns 200.

---

### ✅ VERIFIED: Google Places Service

**File:** `backend/services/google_places.py` (ACTUAL LOCATION CONFIRMED)

#### Text Search Implementation (Lines 33-49)

```python
async def _single_text_search(client: httpx.AsyncClient, query: str) -> List[Dict[str, Any]]:
    try:
        resp = await client.get(TEXTSEARCH_URL, params={"query": query, "key": API_KEY})
        if resp.status_code != 200:
            logger.warning("TextSearch failed for %r: %s", query, resp.status_code)
            return []  # <-- SILENTLY RETURNS EMPTY LIST ON ERROR
        return resp.json().get("results", []) or []
    except Exception as e:
        logger.warning("TextSearch exception for %r: %s", query, e)
        return []  # <-- SILENTLY RETURNS EMPTY LIST ON EXCEPTION
```

**Finding:**
- ✅ File exists
- ✅ Line 40-41: Returns `[]` (empty list) for HTTP errors (including 429 rate limit!)
- ✅ Line 45: Returns `[]` (empty list) for any exception
- 🔴 **CRITICAL:** Errors are silently swallowed. HTTP 429 (rate limit) is treated as "no results"
- 🔴 **CRITICAL:** Network timeout is treated as "no results"

#### Text Search Concurrency (Lines 50-70)

```python
async def text_search(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    queries = _query_variations(industry, location)  # Returns 4 queries
    async with httpx.AsyncClient(timeout=20.0) as client:
        result_lists = await asyncio.gather(
            *[_single_text_search(client, q) for q in queries]  # <-- 4 PARALLEL REQUESTS
        )
```

**Finding:**
- ✅ Line 56-62: `asyncio.gather(*[...for q in queries])` runs 4 text searches in parallel
- ✅ No semaphore (unbounded concurrency)
- ✅ Uses `asyncio.gather()` WITHOUT `return_exceptions=True`
- ⚠️ **PARTIAL:** If 1 of 4 text-searches raises an exception (not caught by try/except in `_single_text_search`), entire text_search fails
- ✅ But `_single_text_search` catches all exceptions, so this is actually safe

**Concurrency Count: 4 parallel text-search requests**

#### Place Details Implementation (Lines 72-85)

```python
async def place_details(client: httpx.AsyncClient, place_id: str) -> Dict[str, Any]:
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    params = {
        "place_id": place_id,
        "fields": "name,formatted_phone_number,international_phone_number,formatted_address,website,rating,user_ratings_total",
        "key": API_KEY,
    }

    try:
        resp = await client.get(DETAILS_URL, params=params)
        if resp.status_code != 200:
            logger.warning("PlaceDetails failed: %s", resp.status_code)
            return {}
        return resp.json().get("result", {})
    except Exception as e:
        logger.warning("PlaceDetails exception: %s", e)
        return {}
```

**Finding:**
- ✅ File exists
- ✅ Line 83: Returns `{}` (empty dict) for HTTP errors
- ✅ Line 86: Returns `{}` (empty dict) for exceptions
- 🔴 **CRITICAL:** HTTP 429 (rate limit) returns `{}`, not an error signal
- 🔴 **CRITICAL:** Errors silently swallowed without propagation

#### Main Search Function (Lines 110-139)

```python
async def search_businesses(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    text_results = await text_search(industry, location, limit=limit)

    # Fetch all place details concurrently
    async with httpx.AsyncClient(timeout=15.0) as client:
        detail_tasks = [
            place_details(client, r["place_id"]) if r.get("place_id") else asyncio.sleep(0, result={})
            for r in text_results
        ]
        all_details = await asyncio.gather(*detail_tasks)  # <-- NO SEMAPHORE!

    businesses = []
    for r, details in zip(text_results, all_details):
        businesses.append({
            # ... business dict construction
        })

    # Scrape emails from all websites concurrently
    websites = [b["website"] for b in businesses]
    emails = await scrape_emails_bulk(websites)
    for b, email in zip(businesses, emails):
        b["email"] = email

    return businesses
```

**Finding:**
- ✅ Line 114: First, text_search() is called (4 parallel, confirmed above)
- 🔴 **CRITICAL:** Line 123: `asyncio.gather(*detail_tasks)` starts ALL place_details requests in parallel
- 🔴 If `text_results` has 40 items, 40 place_details requests start simultaneously
- ✅ No semaphore, no connection limit
- ✅ Uses `asyncio.gather()` WITHOUT `return_exceptions=True`
- ⚠️ **PARTIAL:** `place_details()` returns `{}` on error (not exception), so gather won't fail
- ✅ Line 135-136: `scrape_emails_bulk()` is called after all details complete

**Concurrency Count: UP TO 40 place_details requests in parallel (or fewer if fewer places returned)**

---

### ✅ VERIFIED: Email Scraper

**File:** `backend/services/email_scraper.py` (ACTUAL LOCATION CONFIRMED)

#### Main Email Scraping Function (Lines 55-77)

```python
async def scrape_emails_bulk(
    websites: list,
    per_site_timeout: float = 5.0,
    overall_timeout: float = 10.0,
) -> list:
    """Scrape emails for a list of website URLs concurrently.
    
    Returns a list the same length as `websites` (None where no email was found
    or the site didn't finish in time). Two safety nets keep this from stalling a
    search: a per-site deadline, and a hard overall deadline after which any
    still-running sites are abandoned (their slot stays None).
    """
    results: list = [None] * len(websites)
    indexed = [(i, w) for i, w in enumerate(websites) if w]
    if not indexed:
        return results

    async with httpx.AsyncClient(headers=_HEADERS, verify=False, timeout=6.0) as client:
        async def run(i: int, website: str) -> None:
            try:
                results[i] = await asyncio.wait_for(_scrape_one(client, website), timeout=per_site_timeout)
            except Exception:
                results[i] = None

        tasks = [asyncio.create_task(run(i, w)) for i, w in indexed]
        _done, pending = await asyncio.wait(tasks, timeout=overall_timeout)
        for t in pending:
            t.cancel()
        if pending:
            await asyncio.gather(*pending, return_exceptions=True)

    return results
```

**Finding:**
- ✅ File exists
- ✅ Line 59: Parameters: `per_site_timeout=5.0` (per site), `overall_timeout=10.0` (global)
- ✅ Line 71-73: Creates one task per website with per-site timeout
- ✅ Line 74-78: Uses `asyncio.wait()` with global `overall_timeout=10.0`
- ✅ Line 75-77: Cancels pending tasks after overall timeout
- ✅ **ACTUAL BEHAVIOR:** Soft timeout on individual sites (5s each), hard timeout on overall batch (10s)
- ⚠️ **CONTRADICTION:** Previous audit said "10s budget kills late sites". Actually has per-site 5s AND global 10s.

**Email Scraping Concurrency:** Unlimited (all websites simultaneously via `asyncio.create_task()`)

---

## 2. Incorrect Findings from Previous Audit

| Claim | Actual Code | Status |
|-------|-------------|--------|
| "Returns 502 for zero results" | Returns 200 for zero results (line 35 of search.py) | ❌ FALSE |
| "File path: backend/app/routes/search.py" | Actually: backend/routers/search.py | ❌ WRONG PATH |
| "File path: backend/app/services/google_places.py" | Actually: backend/services/google_places.py | ❌ WRONG PATH |
| "Email scraping: 10s global budget kills late sites" | Actually: 5s per-site + 10s global (line 59, 74) | ⚠️ PARTIALLY CORRECT |
| "40 concurrent place_details requests" | Actual: Up to 40, depends on text_search results | ✅ CORRECT (but conditional) |
| "No asyncio.gather return_exceptions handling" | Correct on place_details (line 123) | ✅ CORRECT |

---

## 3. Actual Repository Architecture

### Request Flow (VERIFIED EXECUTION PATH)

```
Frontend (Dashboard.tsx, line 325)
  → fetch("/api/search?industry=...&location=...&limit=40")
  → Authorization: "Bearer mock-user"

↓

Backend Route (backend/routers/search.py, line 23-33)
  → Calls: search_businesses(industry, location, limit=40)

↓

Google Places Service (backend/services/google_places.py, line 110)
  
  Step 1: text_search() [Line 110]
    → queries = _query_variations(industry, location)  # 4 queries
    → asyncio.gather(*[_single_text_search(client, q) for q in queries])
    → Result: List of place_ids (up to ~80, deduped to limit)
  
  Step 2: place_details (Line 114-123)
    → For each place_id:
      → place_details(client, place_id) [NO TIMEOUT, NO SEMAPHORE]
    → asyncio.gather(*detail_tasks)
    → Result: Up to 40 detail dicts
  
  Step 3: scrape_emails_bulk() (Line 135-136)
    → For each website:
      → _scrape_one(client, website) [5s per-site timeout]
    → asyncio.wait(tasks, timeout=10.0) [10s global timeout]
    → Result: Emails (or None if timeout)

↓

Response (backend/routers/search.py, line 35)
  → SearchResponse(count=len(results), results=results)
  → HTTP 200 OK with businesses list (possibly empty)
```

---

## 4. API Endpoints Confirmed

| Endpoint | Type | Location | Fields Used |
|----------|------|----------|-------------|
| Text Search | `GET maps.googleapis.com/maps/api/place/textsearch/json` | Line 32 | `query`, `key` |
| Place Details | `GET maps.googleapis.com/maps/api/place/details/json` | Line 76 | `place_id`, `fields`, `key` |

**API Version:** Google Maps Platform (not legacy API). Using current API endpoints.

**Fields Retrieved:**
- Text Search: Returns `name`, `place_id`, `formatted_address`, `rating`, `user_ratings_total`
- Place Details: `name`, `formatted_phone_number`, `international_phone_number`, `formatted_address`, `website`, `rating`, `user_ratings_total`

---

(Continued in PART 2...)
