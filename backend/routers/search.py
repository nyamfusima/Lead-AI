from fastapi import APIRouter, Depends, HTTPException, Query, Header
from typing import List, Optional
from ..schemas import SearchResponse, Business
from ..auth import verify_jwt
from ..services.google_places import search_businesses

router = APIRouter()


def get_current_user(authorization: Optional[str] = Header(None)):
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Invalid Authorization header format")
    token = authorization.split(" ", 1)[1]
    payload = verify_jwt(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload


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
