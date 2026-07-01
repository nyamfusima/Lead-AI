import os
import asyncio
import logging
from typing import List, Dict, Any, Optional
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


async def _single_text_search(client: httpx.AsyncClient, query: str) -> List[Dict[str, Any]]:
    try:
        resp = await client.get(TEXTSEARCH_URL, params={"query": query, "key": API_KEY})
        if resp.status_code != 200:
            logger.warning("TextSearch failed for %r: %s", query, resp.status_code)
            return []
        return resp.json().get("results", []) or []
    except Exception as e:
        logger.warning("TextSearch exception for %r: %s", query, e)
        return []


async def text_search(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    """Fetch up to `limit` unique businesses by merging parallel query variations."""
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    queries = _query_variations(industry, location)
    async with httpx.AsyncClient(timeout=20.0) as client:
        result_lists = await asyncio.gather(*[_single_text_search(client, q) for q in queries])

    seen: set = set()
    merged: List[Dict[str, Any]] = []
    for lst in result_lists:
        for r in lst:
            pid = r.get("place_id")
            if not pid or pid in seen:
                continue
            seen.add(pid)
            merged.append(r)
            if len(merged) >= limit:
                return merged
    return merged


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


async def search_businesses(industry: str, location: str, limit: int = 40) -> List[Dict[str, Any]]:
    text_results = await text_search(industry, location, limit=limit)

    # Fetch all place details concurrently
    async with httpx.AsyncClient(timeout=15.0) as client:
        detail_tasks = [
            place_details(client, r["place_id"]) if r.get("place_id") else asyncio.sleep(0, result={})
            for r in text_results
        ]
        all_details = await asyncio.gather(*detail_tasks)

    businesses = []
    for r, details in zip(text_results, all_details):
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

    return businesses
