from fastapi import APIRouter, Depends, HTTPException
from typing import List

from ..schemas import (
    ScriptRequest, ScriptResponse, Review,
    WhatsAppRequest, WhatsAppResponse,
)
from ..services.google_places import fetch_reviews
from ..services.script_generator import generate_script, generate_whatsapp_message, MODEL
from .search import get_current_user

router = APIRouter()

# Reviews at or below this star rating are treated as "negative" / pain-point signal.
NEGATIVE_RATING_THRESHOLD = 3


async def _negative_reviews(place_id, passed_reviews) -> List[Review]:
    """Resolve the negative reviews for a lead: use any passed in, else fetch by place_id."""
    reviews: List[Review] = list(passed_reviews or [])
    if not reviews and place_id:
        raw = await fetch_reviews(place_id)
        reviews = [
            Review(
                author=r.get("author_name"),
                rating=r.get("rating"),
                text=r.get("text") or "",
                relative_time=r.get("relative_time_description"),
            )
            for r in raw
            if (r.get("text") or "").strip()
        ]
    return [r for r in reviews if (r.rating or 5) <= NEGATIVE_RATING_THRESHOLD]


@router.post("/script", response_model=ScriptResponse)
async def make_script(req: ScriptRequest, _user: dict = Depends(get_current_user)):
    try:
        negative = await _negative_reviews(req.place_id, req.reviews)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    # Generate the script with Claude.
    try:
        data = await generate_script(
            business_name=req.business_name,
            industry=req.industry,
            location=req.location,
            service_offered=req.service_offered,
            negative_reviews=[r.model_dump() for r in negative],
        )
    except RuntimeError as e:
        # Misconfiguration (missing key/package) or an unparseable model response.
        raise HTTPException(status_code=503, detail=str(e))

    return ScriptResponse(
        business_name=req.business_name,
        pain_points=data["pain_points"],
        opening_line=data["opening_line"],
        script=data["script"],
        objection_responses=data["objection_responses"],
        negative_reviews_used=negative,
        model=MODEL,
    )


@router.post("/whatsapp", response_model=WhatsAppResponse)
async def make_whatsapp(req: WhatsAppRequest, _user: dict = Depends(get_current_user)):
    try:
        negative = await _negative_reviews(req.place_id, req.reviews)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    try:
        data = await generate_whatsapp_message(
            business_name=req.business_name,
            industry=req.industry,
            location=req.location,
            service_offered=req.service_offered,
            negative_reviews=[r.model_dump() for r in negative],
        )
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))

    return WhatsAppResponse(business_name=req.business_name, message=data["message"], model=MODEL)
