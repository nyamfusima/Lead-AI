# AutoReach Phase 1 Implementation - Quick Reference

**Purpose:** One-page reference for Phase 1 (critical reliability fixes)  
**Duration:** 10-12 hours  
**Files to Modify:** 5-7 files  
**Effort Breakdown:** Semaphore (2-4h) + Error Classification (4-6h) + Tests (2-3h)

---

## Task 1: Add Semaphore to Place-Details (2-4 hours)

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

**Problem:** 40 simultaneous requests fire at Google API → 2 users = 80 requests → 429 rate limit

**Solution:**

```python
# At module level, add:
class GooglePlacesService:
    def __init__(self, api_key: str, semaphore_limit: int = 10):
        self.api_key = api_key
        self.semaphore = asyncio.Semaphore(semaphore_limit)
    
    async def _get_place_details_bounded(self, client, params):
        """Fetch place details with bounded concurrency."""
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

**Test:** Create single-user benchmark, measure latency before/after (should be <5% overhead)

---

## Task 2: Implement Error Classification (4-6 hours)

### Step 2a: Define Error Classes

**Location:** Top of `backend/services/google_places.py`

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
```

### Step 2b: Update `_single_text_search()` (Lines 40-45)

**Current:**
```python
async def _single_text_search(self, query: str, location: str) -> List[Dict]:
    try:
        response = await self.client.get(...)
    except Exception:
        return []  # ← Error swallowing
```

**Fixed:**
```python
async def _single_text_search(self, query: str, location: str) -> List[Dict]:
    try:
        response = await self.client.get(...)
        
        if response.status_code == 429:
            raise RateLimitError("Rate limited by Google Places API")
        elif response.status_code >= 500:
            raise APIError(f"Google API error: {response.status_code}")
        elif response.status_code != 200:
            raise APIError(f"Google API returned {response.status_code}")
        
        data = response.json()
        return data.get("results", [])
    
    except (asyncio.TimeoutError, TimeoutError) as e:
        raise NetworkError(f"Request timeout: {e}")
    except (SearchError):
        raise  # Re-raise our custom errors
    except Exception as e:
        raise NetworkError(f"Network error: {e}")
```

### Step 2c: Update `place_details()` (Lines 83-86)

**Current:**
```python
try:
    result = response.json()
except Exception:
    return {}  # ← Error swallowing
```

**Fixed:**
```python
if response.status_code == 429:
    raise RateLimitError("Rate limited by Google Places API")
elif response.status_code >= 500:
    raise APIError(f"Google API error: {response.status_code}")
elif response.status_code != 200:
    raise APIError(f"Google API returned {response.status_code}")

try:
    result = response.json()
except Exception as e:
    raise NetworkError(f"Failed to parse response: {e}")
```

### Step 2d: Update `search()` Route (Lines 30-35)

**File:** `backend/routers/search.py`

**Current:**
```python
@router.get("/search")
async def search(industry: str, location: str):
    try:
        results = await google_places.search_businesses(industry, location)
        return {"count": len(results), "results": results}
    except Exception as e:
        return JSONResponse(status_code=502, content={"error": str(e)})
```

**Fixed:**
```python
from backend.services.google_places import RateLimitError, APIError, NetworkError

@router.get("/search")
async def search(industry: str, location: str):
    try:
        results = await google_places.search_businesses(industry, location)
        return {
            "status": "success",
            "count": len(results),
            "results": results,
            "error": None
        }
    except RateLimitError as e:
        return JSONResponse(
            status_code=429,
            content={
                "status": "error",
                "error": "rate_limited",
                "message": str(e),
                "count": 0,
                "results": []
            }
        )
    except APIError as e:
        return JSONResponse(
            status_code=502,
            content={
                "status": "error",
                "error": "api_error",
                "message": str(e),
                "count": 0,
                "results": []
            }
        )
    except NetworkError as e:
        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "error": "network_error",
                "message": str(e),
                "count": 0,
                "results": []
            }
        )
```

---

## Task 3: Update Response Schemas (1-2 hours)

**File:** `backend/schemas.py`

**Add:**
```python
from typing import Optional

class SearchError(BaseModel):
    error: str  # "rate_limited", "api_error", "network_error"
    message: str

class SearchResponse(BaseModel):
    status: str  # "success", "error"
    count: int
    error: Optional[SearchError] = None
    results: List[Dict] = []
```

---

## Task 4: Update Frontend Error Handling (1-2 hours)

**File:** `src/pages/Dashboard.tsx`

**Current (LINES 325-365):**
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

**Fixed:**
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
    
    setSearchResults(data.results || []);
};
```

---

## Task 5: Add Error Handling Tests (2-3 hours)

**File:** `backend/tests/test_error_handling.py` (NEW)

```python
import pytest
from unittest.mock import AsyncMock, patch
from backend.routers.search import router
from backend.services.google_places import RateLimitError, APIError, NetworkError
from fastapi.testclient import TestClient

client = TestClient(router)

@pytest.mark.asyncio
async def test_rate_limit_returns_429():
    """Test that 429 from Google Places returns HTTP 429 to client."""
    with patch('backend.services.google_places.search_businesses') as mock_search:
        mock_search.side_effect = RateLimitError("Rate limited")
        
        response = client.get("/search?industry=plumber&location=Cape+Town")
        
        assert response.status_code == 429
        assert response.json()["error"] == "rate_limited"

@pytest.mark.asyncio
async def test_zero_results_returns_200():
    """Test that genuine zero results returns 200 with count=0."""
    with patch('backend.services.google_places.search_businesses') as mock_search:
        mock_search.return_value = []
        
        response = client.get("/search?industry=plumber&location=Cape+Town")
        
        assert response.status_code == 200
        assert response.json()["count"] == 0
        assert response.json()["status"] == "success"

@pytest.mark.asyncio
async def test_network_timeout_returns_503():
    """Test that timeout returns 503."""
    with patch('backend.services.google_places.search_businesses') as mock_search:
        mock_search.side_effect = NetworkError("Request timeout")
        
        response = client.get("/search?industry=plumber&location=Cape+Town")
        
        assert response.status_code == 503
        assert response.json()["error"] == "network_error"

@pytest.mark.asyncio
async def test_api_error_returns_502():
    """Test that API error returns 502."""
    with patch('backend.services.google_places.search_businesses') as mock_search:
        mock_search.side_effect = APIError("API returned 500")
        
        response = client.get("/search?industry=plumber&location=Cape+Town")
        
        assert response.status_code == 502
        assert response.json()["error"] == "api_error"
```

**Run tests:**
```bash
pytest backend/tests/test_error_handling.py -v
```

---

## Verification Checklist

Before considering Phase 1 complete:

- [ ] Semaphore allows only N requests simultaneously (test with 2 concurrent users)
- [ ] 429 returns HTTP 429, not 200
- [ ] 500 returns HTTP 502, not 200
- [ ] Timeout returns HTTP 503, not 200
- [ ] Zero results returns HTTP 200 with count=0 (unchanged from before)
- [ ] Error messages are clear to users
- [ ] Single-user latency shows <5% overhead from semaphore
- [ ] All tests pass
- [ ] No new exceptions introduced

---

## Git Commit Message

```
refactor: Implement error classification and bounded concurrency

- Add asyncio.Semaphore to place_details requests (bounded to 10)
  Prevents unbounded concurrent requests from triggering rate limits at 2+ users

- Classify errors explicitly (RateLimitError, APIError, NetworkError)
  Users can now distinguish 429 rate limits from zero-result searches

- Update response schema with error field
  Returns correct HTTP status codes (429, 502, 503) for failures

- Update frontend error handling
  Shows different messages for different error types

Fixes: Google Places API failures indistinguishable from zero results

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

## Success Metrics

After Phase 1 completion:

✅ Single-user search latency: No significant change (<5% overhead)  
✅ 2-user concurrent searches: Both complete without 429 errors  
✅ 429 rate limit: HTTP 429 response (not 200 with empty results)  
✅ User error messages: Clear distinction between error types  
✅ Test coverage: Error handling tests for all scenarios  

---

**Phase 1 Ready to Implement**

Next: Begin Task 1 (semaphore implementation)
