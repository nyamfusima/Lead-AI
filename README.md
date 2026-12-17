# AutoReach

A premium, international SaaS platform that helps freelancers and independent service providers discover businesses, research opportunities, and generate personalized outreach using AI.

![AutoReach](https://img.shields.io/badge/Status-Development-blue)

## Overview

**Find. Understand. Contact. Convert.**

AutoReach enables service providers to discover local and international businesses, uncover opportunities, and create personalized pitches—all without spending hours researching potential clients. Using Google Places API for business discovery and Claude AI for intelligent outreach generation, AutoReach transforms the way freelancers and agencies find and pitch to potential clients.

**Primary headline:** Find better clients. Spend less time prospecting.

## Tech Stack

### Frontend
- **React 18** + **TypeScript** — Modern component-based UI
- **Vite** — Fast build tooling and HMR
- **Tailwind CSS** — Utility-first styling
- **shadcn/ui** — Accessible UI components
- **Framer Motion** — Smooth animations
- **React Router** — Client-side routing
- **React Query** — Server state management

### Backend
- **FastAPI** — Python async web framework
- **Supabase** — PostgreSQL database with Row Level Security
- **Claude AI** — Anthropic API for outreach generation
- **Google Places API** — Business discovery and enrichment
- **WhatsApp** — Outreach and prospect communication

## Features

### 🔍 Business Discovery
- Search by industry, location, and service type
- Real-time results from Google Places API
- Business images and enriched profiles
- Rating and review data
- Phone numbers and websites
- International location support

### 📊 Dashboard
- Personalized prospect workspace
- Search and discover leads
- Manage prospects and pipeline
- Activity tracking and follow-ups
- Quick actions and analytics
- Recent activity feed

### 🤖 AI-Powered Outreach
- Claude AI-generated personalized pitches
- WhatsApp integration for direct contact
- Pre-written scripts and templates
- Prospect research and insights
- Outreach workflow automation

### 💬 Prospect Management
- Lightweight CRM for conversations
- Prospect status tracking
- Notes and activity history
- Contact information management
- Pipeline visualization
- Export and integration capabilities

### 🔐 Authentication
- Google OAuth sign-in
- Secure JWT-based sessions
- Protected routes and API endpoints
- Row-level security on database

## Business Model

**Subscription tiers:**
- **Starter** — Perfect for freelancers starting out
- **Pro** — For growing service providers
- **Agency** — For teams and agencies

Target: USD pricing, R50,000 MRR (South African base), international expansion ready.

## Project Structure

```
├── frontend/                 # React + Vite app (package.json, vite.config.ts, .env, ...)
│   ├── public/               # Static assets
│   └── src/
│       ├── components/           # Reusable UI components
│       │   ├── ui/               # shadcn/ui components
│       │   ├── Navbar.tsx        # Navigation bar
│       │   ├── SearchForm.tsx    # Business discovery search
│       │   ├── LeadCard.tsx      # Prospect card display
│       │   ├── ResultsTable.tsx  # Search results view
│       │   ├── WhatsAppModal.tsx # Outreach interface
│       │   ├── ScriptModal.tsx   # AI script generation
│       │   └── ...
│       ├── pages/                # Route pages
│       │   ├── Index.tsx         # Landing page
│       │   ├── Login.tsx         # Authentication
│       │   ├── Dashboard.tsx     # Main workspace
│       │   ├── Referrals.tsx     # Referral program
│       │   └── ...
│       ├── hooks/                # Custom React hooks
│       ├── lib/                  # Utility functions and API client
│       ├── contexts/             # React Context (Auth, etc.)
│       └── integrations/         # External service integrations
├── backend/
│   ├── main.py               # FastAPI application
│   ├── auth.py               # Authentication logic
│   ├── schemas.py            # Data models
│   ├── routers/              # API route handlers
│   │   ├── search.py         # Business search endpoint
│   │   ├── reviews.py        # Review and enrichment
│   │   ├── webhooks.py       # Webhook handlers
│   │   └── script.py         # AI script generation
│   └── services/             # Business logic
│       ├── google_places.py  # Google Places integration
│       ├── script_generator.py # Claude AI integration
│       └── email_scraper.py  # Email extraction service
├── supabase/
│   ├── migrations/           # Database schema migrations
│   ├── functions/            # Edge functions
│   └── config.toml           # Supabase configuration
└── api/                      # Vercel serverless entrypoint for the backend
```

## Database Schema

### profiles
| Column     | Type      | Description              |
|------------|-----------|--------------------------|
| id         | UUID      | User ID (from auth)      |
| email      | TEXT      | User email               |
| full_name  | TEXT      | Display name             |
| avatar_url | TEXT      | Profile picture URL      |
| credits    | INTEGER   | Available search credits |
| created_at | TIMESTAMP | Account creation         |

### prospects
| Column        | Type      | Description                    |
|---------------|-----------|--------------------------------|
| id            | UUID      | Prospect ID                    |
| user_id       | UUID      | Owner's user ID                |
| name          | TEXT      | Business name                  |
| category      | TEXT      | Industry/category              |
| phone         | TEXT      | Contact phone                  |
| address       | TEXT      | Business address               |
| website       | TEXT      | Website URL (if exists)        |
| has_website   | BOOLEAN   | Website status                 |
| rating        | FLOAT     | Business rating                |
| reviews_count | INTEGER   | Number of reviews              |
| status        | TEXT      | Prospect status (new/contacted/interested/converted) |
| notes         | TEXT      | User notes                     |
| created_at    | TIMESTAMP | When prospect was saved        |

### outreach_history
| Column      | Type      | Description                 |
|-------------|-----------|-----------------------------| 
| id          | UUID      | Outreach ID                 |
| prospect_id | UUID      | Target prospect             |
| method      | TEXT      | Contact method (WhatsApp/email/etc) |
| message     | TEXT      | Outreach message sent       |
| status      | TEXT      | Delivery status             |
| created_at  | TIMESTAMP | When outreach was sent      |

## API Endpoints

### GET /search
Search for businesses by industry and location.

**Query Parameters:**
- `industry` — Business type (e.g., "plumber", "dentist")
- `location` — Geographic area (e.g., "Cape Town")
- `country` — Country code (optional, for international search)
- `limit` — Results limit (depends on user tier)

**Response:**
```json
{
  "count": 15,
  "results": [
    {
      "id": "place_id",
      "name": "Business Name",
      "category": "Industry",
      "phone": "+27 123 456 789",
      "address": "123 Main St, City",
      "website": "https://example.com",
      "has_website": true,
      "rating": 4.5,
      "reviews_count": 128,
      "photos": ["photo_url_1", "photo_url_2"]
    }
  ]
}
```

### POST /prospects
Save a prospect to the user's pipeline.

### POST /outreach/whatsapp
Send WhatsApp outreach to a prospect.

### GET /outreach/history
Retrieve outreach history for a prospect.

## Development Workflow

### Quick Start

**Windows (PowerShell):**

Terminal 1 — Backend:
```powershell
cd C:\Users\xmr\Desktop\Lead-AI
.venv\Scripts\activate.bat
set GOOGLE_PLACES_API_KEY=your_key_here
set CLAUDE_API_KEY=your_claude_key
set FRONTEND_ORIGINS=http://localhost:8080
uvicorn backend.main:app --reload --port 8001
```

Terminal 2 — Frontend:
```powershell
cd C:\Users\xmr\Desktop\Lead-AI\frontend
$env:Path = [System.Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [System.Environment]::GetEnvironmentVariable('Path','User')
& "C:\Program Files\nodejs\npm.cmd" run dev
```

Then open http://localhost:8080.

**macOS/Linux:**

Terminal 1 — Backend:
```bash
cd ~/Lead-AI
source .venv/bin/activate
export GOOGLE_PLACES_API_KEY=your_key
export CLAUDE_API_KEY=your_claude_key
export FRONTEND_ORIGINS=http://localhost:8080
uvicorn backend.main:app --reload --port 8001
```

Terminal 2 — Frontend:
```bash
cd ~/Lead-AI/frontend
npm run dev
```

Then open http://localhost:8080.

### Setup

1. **Install dependencies** (already done):
```bash
(cd frontend && npm install)         # Frontend
python -m venv .venv                 # Backend
source .venv/bin/activate            # Activate venv
pip install -r backend/requirements.txt
```

2. **Configure environment variables:**

Create a `frontend/.env` file:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_key
VITE_API_URL=http://localhost:8001
```

3. **Backend environment variables:**

Set in your terminal or `.env.backend`:
```bash
GOOGLE_PLACES_API_KEY=your_key
CLAUDE_API_KEY=your_key
FRONTEND_ORIGINS=http://localhost:8080
AUTH_JWT_SECRET=your_secret          # Optional
```

### Frontend Commands

Run from the `frontend/` directory:

```bash
npm install       # install dependencies
npm run dev       # start dev server (http://localhost:8080)
npm run build     # production build
npm run preview   # preview production build
npm run lint      # run eslint
npm test          # run unit tests (Vitest)
```

### Backend Commands

```bash
# In .venv\Scripts\activate.bat (Windows) or source .venv/bin/activate (macOS/Linux)
uvicorn backend.main:app --reload --port 8001  # development server with hot reload
```

API documentation: http://localhost:8001/docs

### Troubleshooting

- **"Search failed — could not reach the backend"**: Ensure backend is running on port 8001 and `VITE_API_URL=http://localhost:8001`
- **Port already in use**: Change port with `--port 8002` and update `VITE_API_URL`
- **Google Places API errors**: Verify `GOOGLE_PLACES_API_KEY` is set and has Places API enabled
- **Claude API errors**: Verify `CLAUDE_API_KEY` is set and valid

## Environment Variables

| Variable | Used by | Description |
|----------|---------|-------------|
| `VITE_SUPABASE_URL` | Frontend | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend | Supabase public (anon) key |
| `VITE_API_URL` | Frontend | Backend base URL (e.g. `http://localhost:8001`) |
| `GOOGLE_PLACES_API_KEY` | Backend | Required for business search |
| `FRONTEND_ORIGINS` | Backend | Allowed CORS origins (default `*`) |
| `OPENAI_API_KEY` | Backend | Optional, for script generation (`OPENAI_MODEL` defaults to `gpt-4o`) |
| `AUTH_JWT_SECRET` | Backend | Optional, enables real JWT verification |

## Security

- Row Level Security (RLS) on all database tables
- Users can only access their own data
- JWT verification on protected endpoints
- Secure secret management via environment variables
- CORS configured for authorized origins
- API rate limiting for search and outreach operations

## Contributing

This is an active SaaS product under development. Please follow:

- Existing code patterns and directory structure
- Component and hook naming conventions
- Database migration practices
- API contract stability
- Testing requirements

## License

© 2024 AutoReach. All rights reserved.

## Support

For questions or issues during development, refer to:

- API documentation: http://localhost:8001/docs
- Supabase dashboard for database inspection
- Backend logs for server-side errors
- Browser console for frontend errors
