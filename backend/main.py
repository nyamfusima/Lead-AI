import os
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from .routers import search as search_router
from .routers import webhooks as webhooks_router
from .routers import script as script_router
from .routers import reviews as reviews_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Leads AI - Backend (FastAPI)")

# CORS - allow frontend origin(s)
# Default "*" works for Vercel same-origin rewrites and header-based auth (no cookies).
# Set FRONTEND_ORIGINS=https://yourdomain.com in env to restrict to specific origins.
_raw_origins = os.environ.get("FRONTEND_ORIGINS", "*")
FRONTEND_ORIGINS = _raw_origins.split(",") if _raw_origins != "*" else ["*"]
ALLOW_CREDENTIALS = _raw_origins != "*"

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(search_router.router)
app.include_router(webhooks_router.router)
app.include_router(script_router.router)
app.include_router(reviews_router.router)


@app.get("/")
async def root():
    return {"status": "ok", "service": "leads-ai-backend"}
