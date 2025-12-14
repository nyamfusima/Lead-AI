from fastapi import APIRouter, Request, HTTPException
from ..schemas import Lead, WebhookResponse
import logging

router = APIRouter()
logger = logging.getLogger("webhooks")


@router.post("/webhook/export", response_model=WebhookResponse, status_code=202)
async def export_leads(request: Request):
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    # Simulate sending to Google Sheets / Zapier by logging payload
    logger.info("Received webhook export payload: %s", payload)

    # In production you would enqueue background job or call Zapier webhook here
    return WebhookResponse(status="accepted", message="Payload logged for export")
