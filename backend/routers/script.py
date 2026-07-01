from fastapi import APIRouter, Depends, HTTPException
from typing import List

from ..schemas import ScriptRequest, ScriptResponse, Review
from ..services.google_places import fetch_reviews
from ..services.script_generator import generate_script, MODEL
from .search import get_current_user

router = APIRouter()

# Reviews at or below this star rating are treated as "negative" / pain-point signal.
NEGATIVE_RATING_THRESHOLD = 3


@router.post("/script", response_model=ScriptResponse)
async def make_script(req: ScriptRequest, _user: dict = Depends(get_current_user)):
    # 1. Gather reviews — use any the client passed, otherwise fetch by place_id.
    reviews: List[Review] = list(req.reviews or [])
    if not reviews and req.place_id:
        try:
            raw = await fetch_reviews(req.place_id)
        except RuntimeError as e:
            raise HTTPException(status_code=502, detail=str(e))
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

    # 2. Keep only the negative reviews — those are the cold-call leverage.
    negative = [r for r in reviews if (r.rating or 5) <= NEGATIVE_RATING_THRESHOLD]

    # 3. Generate the script with Claude.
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
