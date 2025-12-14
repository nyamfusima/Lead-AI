# Webwise LeadFinder

A professional SaaS application that helps freelancers and agencies find local businesses without websites — turning them into potential clients.

![Webwise LeadFinder](https://img.shields.io/badge/Status-Demo-blue)

## Overview

Webwise LeadFinder uses Google Places API to search for local businesses by industry and location, identifying which ones lack a website presence. This enables web developers, digital agencies, and freelancers to find and pitch services to businesses that need online presence.

## Tech Stack

### Frontend
- **React 18** + **TypeScript** — Modern component-based UI
- **Vite** — Fast build tooling and HMR
- **Tailwind CSS** — Utility-first styling
- **shadcn/ui** — Beautiful, accessible UI components
- **Framer Motion** — Smooth animations and transitions
- **React Router** — Client-side routing
- **React Query** — Server state management

### Backend (Lovable Cloud)
- **Edge Functions** — TypeScript/Deno serverless functions
- **PostgreSQL** — Relational database with Row Level Security
- **Google OAuth** — Secure authentication
- **Google Places API** — Business search and details

## Features

### 🔍 Business Search
- Search by industry and location
- Real-time results from Google Places API
- Website status detection (has/doesn't have website)
- Phone numbers and addresses included
- Up to 20 results per search

### 📊 Dashboard
- Personalized welcome message
- Search directly from dashboard
- Save leads to personal list
- View and manage saved leads
- Export results to CSV

### 🔐 Authentication
- Google OAuth sign-in
- Secure JWT-based sessions
- Protected routes and API endpoints
- User profile with avatar

### 💳 Pricing Tiers
- **Starter** — R299/month (100 leads)
- **Pro** — R499/month (500 leads)
- **Agency** — R999/month (Unlimited leads)

## Project Structure

```
├── src/
│   ├── components/       # Reusable UI components
│   │   ├── ui/           # shadcn/ui components
│   │   ├── Hero.tsx      # Landing page hero section
│   │   ├── Navbar.tsx    # Navigation bar
│   │   ├── SearchForm.tsx
│   │   ├── ResultsTable.tsx
│   │   └── PricingModal.tsx
│   ├── pages/            # Route pages
│   │   ├── Index.tsx     # Landing page
│   │   ├── Login.tsx     # Authentication
│   │   └── Dashboard.tsx # Main app dashboard
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utility functions
│   └── integrations/     # Supabase client
├── supabase/
│   ├── functions/        # Edge functions
│   │   └── search/       # Business search API
│   └── config.toml       # Supabase configuration
└── public/               # Static assets
```

## Database Schema

### profiles
| Column     | Type      | Description           |
|------------|-----------|----------------------|
| id         | UUID      | User ID (from auth)  |
| email      | TEXT      | User email           |
| full_name  | TEXT      | Display name         |
| avatar_url | TEXT      | Profile picture URL  |
| created_at | TIMESTAMP | Account creation     |

### leads
| Column        | Type    | Description              |
|---------------|---------|--------------------------|
| id            | UUID    | Lead ID                  |
| user_id       | UUID    | Owner's user ID          |
| business_name | TEXT    | Business name            |
| phone         | TEXT    | Contact phone            |
| address       | TEXT    | Business address         |
| website       | TEXT    | Website URL (if exists)  |
| has_website   | BOOLEAN | Website status           |
| created_at    | TIMESTAMP | When lead was saved    |

## API Endpoints

### GET /functions/v1/search
Search for businesses by industry and location.

**Query Parameters:**
- `industry` — Business type (e.g., "plumber", "restaurant")
- `location` — Geographic area (e.g., "Cape Town")

**Response:**
```json
{
  "count": 15,
  "results": [
    {
      "name": "Business Name",
      "phone": "+27 123 456 789",
      "address": "123 Main St, City",
      "hasWebsite": false
    }
  ]
}
```

## Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Environment Variables

Environment variables are automatically managed by Lovable Cloud:
- `VITE_SUPABASE_URL` — Backend API URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public API key
- `GOOGLE_PLACES_API_KEY` — Server-side only

## Security

- Row Level Security (RLS) on all database tables
- Users can only access their own data
- JWT verification on protected endpoints
- Secure secret management
- CORS configured for web access

## Demo Mode

The application currently runs in demo mode for testing purposes:
- Authentication is bypassed
- Lead save/delete operations show demo toasts
- Search functionality works with real Google Places API

## License

© 2024 Webwise Africa. All rights reserved.
