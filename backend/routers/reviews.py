from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Dict, Any

from ..schemas import ReviewsResponse, ReviewsSummaryRequest, ReviewsSummaryResponse, Review
from ..services.google_places import fetch_reviews_full
from ..services.script_generator import summarize_reviews, MODEL
from .search import get_current_user

router = APIRouter()

# Reviews at or below this star rating count as "negative".
NEGATIVE_RATING_THRESHOLD = 3


def _to_reviews(raw: List[Dict[str, Any]]) -> List[Review]:
    return [
        Review(
            author=r.get("author_name"),
            rating=r.get("rating"),
            text=r.get("text") or "",
            relative_time=r.get("relative_time_description"),
        )
        for r in raw
        if (r.get("text") or "").strip()
    ]


@router.get("/reviews", response_model=ReviewsResponse)
async def get_reviews(place_id: str = Query(...), _user: dict = Depends(get_current_user)):
    """Fetch a business's reviews and surface the negative ones (verbatim)."""
    try:
        result = await fetch_reviews_full(place_id)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    reviews = _to_reviews(result.get("reviews") or [])
    negative = [r for r in reviews if (r.rating or 5) <= NEGATIVE_RATING_THRESHOLD]

    return ReviewsResponse(
        business_name=result.get("name"),
        rating=result.get("rating"),
        review_count=result.get("user_ratings_total"),
        reviews=reviews,
        negative_reviews=negative,
    )


@router.post("/reviews/summary", response_model=ReviewsSummaryResponse)
async def post_reviews_summary(req: ReviewsSummaryRequest, _user: dict = Depends(get_current_user)):
    """Summarise a set of (negative) reviews into a blurb + recurring themes."""
    try:
        data = await summarize_reviews(req.business_name, [r.model_dump() for r in req.reviews])
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    return ReviewsSummaryResponse(summary=data["summary"], themes=data["themes"], model=MODEL)
