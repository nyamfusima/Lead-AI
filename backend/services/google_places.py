import os
import asyncio
import logging
from typing import List, Dict, Any, Optional, Tuple
import httpx

from .email_scraper import scrape_emails_bulk

logger = logging.getLogger("google_places")

API_KEY = os.environ.get("GOOGLE_PLACES_API_KEY")
TEXTSEARCH_URL = "https://maps.googleapis.com/maps/api/place/textsearch/json"
DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json"


def _query_variations(industry: str, location: str) -> List[str]:
    """Phrasings that surface different businesses for the same intent.

    Each Text Search page returns ~20 results, and the legacy `next_page_token`
    is unreliable, so we fan out across phrasings in parallel and dedupe to get
    more unique businesses for the same industry + location.
    """
    return [
        f"{industry} in {location}",
        f"{industry} {location}",
        f"best {industry} in {location}",
        f"{industry} near {location}",
    ]


class PlacesError(RuntimeError):
    """An upstream Google Places failure.

    Subclasses RuntimeError so existing `except RuntimeError` handlers keep
    working. `kind` is one of: "rate_limited", "denied", "timeout",
    "invalid_request", "upstream".
    """

    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind = kind


# Google returns HTTP 200 with the error in the body's `status` field, so it
# must be checked explicitly — otherwise an API failure (bad key, exhausted
# quota) silently looks like "no businesses found".
_OK_STATUSES = {"OK", "ZERO_RESULTS"}
_STATUS_KIND = {
    "OVER_QUERY_LIMIT": "rate_limited",
    "REQUEST_DENIED": "denied",
    "INVALID_REQUEST": "invalid_request",
}
_KIND_PRIORITY = ("denied", "rate_limited", "timeout", "invalid_request", "upstream")

# Cap concurrent Place Details calls. Firing all ~40 at once invites upstream
# throttling and makes the serverless function's 60s budget less predictable.
DETAILS_CONCURRENCY = 10


async def _single_text_search(
    client: httpx.AsyncClient, query: str
) -> Tuple[List[Dict[str, Any]], Optional[PlacesError]]:
    """Run one Text Search. Returns (results, error); never raises."""
    try:
        resp = await client.get(TEXTSEARCH_URL, params={"query": query, "key": API_KEY})
    except httpx.TimeoutException:
        logger.warning("TextSearch timeout for %r", query)
        return [], PlacesError("timeout", "Google Places did not respond in time.")
    except Exception as e:
        logger.warning("TextSearch exception for %r: %s", query, e)
        return [], PlacesError("upstream", "Could not reach Google Places.")

    if resp.status_code == 429:
        return [], PlacesError("rate_limited", "Google Places rate limit reached.")
    if resp.status_code != 200:
        logger.warning("TextSearch failed for %r: %s", query, resp.status_code)
        return [], PlacesError("upstream", f"Google Places returned HTTP {resp.status_code}.")

    try:
        body = resp.json()
    except ValueError:
        return [], PlacesError("upstream", "Google Places returned an unreadable response.")

    status = body.get("status", "OK")
    if status not in _OK_STATUSES:
        logger.warning("TextSearch status %s for %r: %s", status, query, body.get("error_message"))
        return [], PlacesError(_STATUS_KIND.get(status, "upstream"), f"Google Places request failed ({status}).")
    return body.get("results", []) or [], None


async def text_search_with_meta(
    industry: str, location: str, limit: int = 40
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """Fetch up to `limit` unique businesses by merging parallel query variations.

    Returns (results, warnings). Raises PlacesError when EVERY query failed, so
    an upstream outage is never reported as a successful empty search. When only
    some queries failed, the merged results come back with a warning.
    """
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    queries = _query_variations(industry, location)
    async with httpx.AsyncClient(timeout=20.0) as client:
        outcomes = await asyncio.gather(*[_single_text_search(client, q) for q in queries])

    errors = [err for _, err in outcomes if err is not None]
    if errors and len(errors) == len(outcomes):
        raise min(errors, key=lambda e: _KIND_PRIORITY.index(e.kind))

    warnings: List[str] = []
    if errors:
        warnings.append(f"{len(errors)} of {len(outcomes)} search queries failed; results may be incomplete.")

    seen: set = set()
    merged: List[Dict[str, Any]] = []
    for lst, _ in outcomes:
        for r in lst:
            pid = r.get("place_id")
            if not pid or pid in seen:
                continue
            seen.add(pid)
            merged.append(r)
            if len(merged) >= limit:
                return merged, warnings
    return merged, warnings


async def text_search(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    """Backwards-compatible wrapper returning only the results."""
    results, _ = await text_search_with_meta(industry, location, limit=limit)
    return results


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


async def fetch_reviews_full(place_id: str) -> Dict[str, Any]:
    """Fetch a place's name/rating/review-count plus its reviews.

    Note: the Google Places API returns at most ~5 reviews per place ("most
    relevant"), and scraping the full review set off Google Maps would violate
    Google's Terms of Service. We work with the reviews the official API exposes
    and let the caller filter for the negative ones.

    Returns the Place Details `result` dict, which contains: name, rating,
    user_ratings_total, and reviews (each review: author_name, rating, text,
    relative_time_description, time).
    """
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    params = {
        "place_id": place_id,
        "fields": "name,rating,user_ratings_total,reviews",
        "reviews_sort": "newest",
        "key": API_KEY,
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            resp = await client.get(DETAILS_URL, params=params)
            if resp.status_code != 200:
                logger.warning("PlaceDetails(reviews) failed: %s", resp.status_code)
                return {}
            return resp.json().get("result", {}) or {}
        except Exception as e:
            logger.warning("PlaceDetails(reviews) exception: %s", e)
            return {}


async def fetch_reviews(place_id: str) -> List[Dict[str, Any]]:
    """Convenience wrapper returning just the list of reviews for a place."""
    result = await fetch_reviews_full(place_id)
    return result.get("reviews", []) or []


async def _capped_details(
    client: httpx.AsyncClient, sem: asyncio.Semaphore, place_id: Optional[str]
) -> Optional[Dict[str, Any]]:
    """Place Details under the concurrency cap. Returns None when the lookup failed."""
    if not place_id:
        return {}
    async with sem:
        details = await place_details(client, place_id)
    return details or None


async def search_businesses_with_meta(
    industry: str, location: str, limit: int = 40
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """Search + enrich. Returns (businesses, warnings); raises PlacesError on total failure."""
    text_results, warnings = await text_search_with_meta(industry, location, limit=limit)

    sem = asyncio.Semaphore(DETAILS_CONCURRENCY)
    async with httpx.AsyncClient(timeout=15.0) as client:
        all_details = await asyncio.gather(
            *[_capped_details(client, sem, r.get("place_id")) for r in text_results]
        )

    missing = sum(1 for d in all_details if d is None)
    if missing:
        warnings.append(f"Contact details could not be loaded for {missing} of {len(text_results)} businesses.")

    businesses = []
    for r, details in zip(text_results, all_details):
        details = details or {}
        businesses.append({
            "place_id": r.get("place_id"),
            "business_name": details.get("name") or r.get("name"),
            "phone": details.get("formatted_phone_number"),
            "phone_intl": details.get("international_phone_number"),
            "address": details.get("formatted_address") or r.get("formatted_address"),
            "website": details.get("website"),
            "has_website": bool(details.get("website")),
            "rating": details.get("rating") or r.get("rating"),
            "review_count": details.get("user_ratings_total") or r.get("user_ratings_total"),
            "email": None,
        })

    # Scrape emails from all websites concurrently
    websites = [b["website"] for b in businesses]
    emails = await scrape_emails_bulk(websites)
    for b, email in zip(businesses, emails):
        b["email"] = email

    return businesses, warnings


async def search_businesses(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    """Backwards-compatible wrapper returning only the businesses."""
    businesses, _ = await search_businesses_with_meta(industry, location, limit=limit)
    return businesses
