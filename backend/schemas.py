from typing import Optional, List
from pydantic import BaseModel, Field


class AuthVerifyRequest(BaseModel):
    token: str = Field(..., description="JWT token from frontend")


class AuthVerifyResponse(BaseModel):
    sub: str
    email: Optional[str] = None
    raw: dict


class Business(BaseModel):
    business_name: str
    phone: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    has_website: bool = False


class SearchResponse(BaseModel):
    count: int
    results: List[Business]


class Lead(BaseModel):
    business_name: str
    phone: Optional[str] = None
    address: Optional[str] = None
    website: Optional[str] = None
    has_website: Optional[bool] = None


class WebhookResponse(BaseModel):
    status: str
    message: Optional[str] = None
