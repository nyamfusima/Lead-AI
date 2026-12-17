from typing import Optional, List
from pydantic import BaseModel, Field


class AuthVerifyRequest(BaseModel):
    token: str = Field(..., description="JWT token from frontend")


class AuthVerifyResponse(BaseModel):
    sub: str
    email: Optional[str] = None
    raw: dict


class Business(BaseModel):
    place_id: Optional[str] = None
    business_name: str
    phone: Optional[str] = None
    phone_intl: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    email: Optional[str] = None
    has_website: bool = False
    rating: Optional[float] = None
    review_count: Optional[int] = None


class SearchResponse(BaseModel):
    count: int
    results: List[Business]
    # Additive, backwards-compatible: true when some upstream calls failed and
    # the results may be incomplete. `warnings` explains what was missed.
    partial: bool = False
    warnings: List[str] = Field(default_factory=list)


class Review(BaseModel):
    author: Optional[str] = None
    rating: Optional[int] = None
    text: str
    relative_time: Optional[str] = None


class ScriptRequest(BaseModel):
    business_name: str
    place_id: Optional[str] = Field(None, description="Google place_id; used to fetch reviews when `reviews` is not supplied")
    industry: Optional[str] = None
    location: Optional[str] = None
    service_offered: Optional[str] = Field(None, description="What the freelancer/agency sells, e.g. 'website design'")
    reviews: Optional[List[Review]] = Field(None, description="Pre-fetched reviews; if omitted, fetched via place_id")


class ScriptResponse(BaseModel):
    business_name: str
    pain_points: List[str]
    opening_line: str
    script: str
    objection_responses: List[str]
    negative_reviews_used: List[Review]
    model: str


class ReviewsResponse(BaseModel):
    business_name: Optional[str] = None
    rating: Optional[float] = None
    review_count: Optional[int] = None
    reviews: List[Review]
    negative_reviews: List[Review]


class ReviewsSummaryRequest(BaseModel):
    business_name: str
    reviews: List[Review]


class ReviewsSummaryResponse(BaseModel):
    summary: str
    themes: List[str]
    model: str


class WhatsAppRequest(BaseModel):
    business_name: str
    place_id: Optional[str] = None
    industry: Optional[str] = None
    location: Optional[str] = None
    service_offered: Optional[str] = None
    reviews: Optional[List[Review]] = None


class WhatsAppResponse(BaseModel):
    business_name: str
    message: str
    model: str


class Lead(BaseModel):
    business_name: str
    phone: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    has_website: Optional[bool] = None
    rating: Optional[float] = None
    review_count: Optional[int] = None


class WebhookResponse(BaseModel):
    status: str
    message: Optional[str] = None
