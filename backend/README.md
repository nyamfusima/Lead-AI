# Leads AI - Python Backend (FastAPI)

Quick start

1. Create a virtualenv and install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
```

2. Configure environment variables:

```bash
export GOOGLE_PLACES_API_KEY=your_google_places_key
export AUTH_JWT_SECRET=optional_jwt_secret_for_real_verification
export FRONTEND_ORIGINS=http://localhost:5173
```

3. Run the dev server:

```bash
uvicorn backend.main:app --reload --port 8001
```

Note: the frontend dev server expects the backend on port **8001** (`VITE_API_URL=http://localhost:8001` in `.env`). Keep these in sync — a mismatch shows up in the UI as "Search failed — could not reach the backend".

Endpoints
- POST `/auth/verify` - verify a JWT (mock if no secret set)
- GET `/search?industry=&location=` - authenticated search, returns businesses
- POST `/webhook/export` - receives lead payloads (logs them, ready for Zapier)

Notes
- The `AgentService` in `agent_service.py` is a placeholder showing where LLM-based
  classification or enrichment logic would be plugged in.
