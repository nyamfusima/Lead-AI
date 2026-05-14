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
        return data.get("results", [])[:limit]


async def place_details(client: httpx.AsyncClient, place_id: str) -> Dict[str, Any]:
    if not API_KEY:
        raise RuntimeError("GOOGLE_PLACES_API_KEY environment variable is not set")

    params = {
        "place_id": place_id,
        "fields": "name,formatted_phone_number,formatted_address,website,rating,user_ratings_total",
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


async def search_businesses(industry: str, location: str, limit: int = 20) -> List[Dict[str, Any]]:
    query = f"{industry} in {location}"
    text_results = await text_search(query, limit=limit)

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
            "business_name": details.get("name") or r.get("name"),
            "phone": details.get("formatted_phone_number"),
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
