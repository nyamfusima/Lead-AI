import os
from typing import List, Dict, Any, Optional
import httpx
import logging

logger = logging.getLogger("google_places")

API_KEY = os.environ.get("GOOGLE_PLACES_API_KEY")
TEXTSEARCH_URL = "https://maps.googleapis.com/maps/api/place/textsearch/json"
DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json"


async def text_search(query: str, limit: int = 20) -> List[Dict[str, Any]]:
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    params = {"query": query, "key": API_KEY, "type": "establishment"}

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(TEXTSEARCH_URL, params=params)
        if resp.status_code != 200:
            logger.error("TextSearch failed: %s %s", resp.status_code, resp.text)
            raise RuntimeError("Google Places TextSearch error")
        data = resp.json()
        results = data.get("results", [])[:limit]
        return results


async def place_details(place_id: str) -> Dict[str, Any]:
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    params = {"place_id": place_id, "fields": "name,formatted_phone_number,formatted_address,website,rating,user_ratings_total", "key": API_KEY}

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(DETAILS_URL, params=params)
        if resp.status_code != 200:
            logger.error("PlaceDetails failed: %s %s", resp.status_code, resp.text)
            raise RuntimeError("Google Places Details error")
        data = resp.json()
        return data.get("result", {})


async def search_businesses(industry: str, location: str, limit: int = 20) -> List[Dict[str, Any]]:
    query = f"{industry} in {location}"
    text_results = await text_search(query, limit=limit)
    businesses = []
    for r in text_results:
        place_id = r.get("place_id")
        try:
            details = await place_details(place_id) if place_id else {}
        except Exception as e:
            logger.warning("Failed to get details for %s: %s", r.get("name"), e)
            details = {}

        business = {
            "business_name": details.get("name") or r.get("name"),
            "phone": details.get("formatted_phone_number"),
            "address": details.get("formatted_address") or r.get("formatted_address"),
            "website": details.get("website"),
            "has_website": bool(details.get("website")),
            "rating": details.get("rating") or r.get("rating"),
            "review_count": details.get("user_ratings_total") or r.get("user_ratings_total"),
        }
        businesses.append(business)

    return businesses
