Leads AI - Full-Stack Lead Generation Platform
----------------------------------------------

Description:
Leads AI is a full-stack SaaS application that helps freelancers and agencies 
find local businesses and check if they have websites. Built with React + TypeScript 
frontend and Lovable Cloud backend (powered by Supabase), it features Google OAuth 
authentication and real-time business search via Google Places API.

Tech Stack:
- Frontend: React 18 + TypeScript + Vite
- Styling: Tailwind CSS + shadcn/ui components
- Animations: Framer Motion
- Backend: FastAPI (Python) — TypeScript edge functions were removed/migrated
- Database: PostgreSQL with Row Level Security (RLS)
- Authentication: Google OAuth via Supabase Auth
- APIs: Google Places API (Text Search + Place Details)

Features:

✅ Google Authentication
- OAuth2 sign-in with Google
- User profiles with name, email, and avatar
- Secure JWT-based sessions
- Protected routes and API endpoints

✅ Business Search
- Search by industry and location
- Real-time results from Google Places API
- Website status detection
- Up to 20 results per search
- Phone numbers and addresses

✅ Dashboard
- Personalized welcome message
- Search businesses directly from dashboard
- Save leads to personal list
- View and manage saved leads
- Delete unwanted leads
- Mobile responsive design

✅ Backend (Edge Functions)
- /search endpoint (authenticated)
  → Searches Google Places API
  → Returns business name, phone, address, website status
  
- Database tables:
  → profiles: User information
  → leads: Saved leads per user
  → RLS policies for data security

Setup Instructions:

1. Clone the repository:
   git clone <YOUR_GIT_URL>
   cd <YOUR_PROJECT_NAME>

2. Install dependencies:
   cd frontend
   npm install

3. Configure Google OAuth:
   a. Go to Google Cloud Console (console.cloud.google.com)
   b. Create a new project or select existing
   c. Enable Google+ API
   d. Create OAuth 2.0 credentials
   e. Add authorized redirect URIs in Lovable Cloud dashboard
   
4. Configure Google Places API:
   a. Enable Places API in Google Cloud Console
   b. Enable Place Details API
   c. Generate API key
   d. API key is stored securely in Lovable Cloud secrets

5. Run locally:
   cd frontend
   npm run dev

Google Authentication Setup:

The app uses Google OAuth for authentication. To configure:

1. Open Lovable Cloud dashboard
2. Navigate to Users → Auth Settings → Google Settings
3. Add your Google OAuth credentials:
   - Client ID
   - Client Secret
4. Configure redirect URLs:
   - Add your preview URL: https://<project-id>.lovable.app
   - Add your deployed URL (if applicable)
   - Add custom domain (if applicable)

Site URL Configuration:
- Lovable Cloud automatically manages Site URL and Redirect URLs
- These are critical for authentication to work properly
- New domains can be added via the backend dashboard

Authentication Flow:

1. User clicks "Continue with Google" on /login
2. Redirected to Google OAuth consent screen
3. After approval, Google redirects back with auth code
4. Lovable Cloud exchanges code for JWT token
5. Profile automatically created in database
6. User redirected to /dashboard
7. JWT token used for all authenticated API calls

Security:

✅ Row Level Security (RLS) policies on all tables
✅ Users can only access their own data
✅ JWT verification on protected endpoints
✅ Secure secret management via Lovable Cloud
✅ CORS configured for web access
✅ Input validation on all endpoints

Database Schema:

profiles:
- id (UUID, references auth.users)
- email (TEXT)
- full_name (TEXT)
- avatar_url (TEXT)
- created_at, updated_at (TIMESTAMP)

leads:
- id (UUID, primary key)
- user_id (UUID, foreign key to profiles)
- business_name (TEXT)
- phone (TEXT)
- email (TEXT, nullable)
- website (TEXT, nullable)
- address (TEXT, nullable)
- has_website (BOOLEAN)
- created_at, updated_at (TIMESTAMP)

Routes:

Public routes:
- / - Landing page
- /login - Google OAuth login

Protected routes (require authentication):
- /dashboard - Main dashboard with search and saved leads

API Endpoints:

GET /search?industry=<industry>&location=<location>
- Headers: Authorization: Bearer <JWT>
- Returns: { count: number, results: Business[] }

Deployment:

The app is automatically deployed via Lovable:
1. Click "Publish" in Lovable editor
2. Edge functions deploy automatically
3. Custom domains can be connected in Project Settings

Local Development:

1. Backend runs on Lovable Cloud (no local setup needed)
2. Frontend runs locally: npm run dev
3. All API calls go to deployed edge functions
4. Database changes via migrations in Lovable

Environment Variables:

All environment variables are automatically managed by Lovable Cloud:
- VITE_SUPABASE_URL
- VITE_SUPABASE_PUBLISHABLE_KEY
- GOOGLE_PLACES_API_KEY (server-side only)

No .env file needed - everything is handled by the platform.

Notes:

- First-time users must sign in with Google
- User sessions persist across browser refreshes
- Saved leads are private to each user
- Google Places API has usage limits/costs
- Consider implementing caching for frequently searched locations
- Export to CSV feature available on search results

Troubleshooting:

If login fails with "requested path is invalid":
→ Check Site URL and Redirect URLs in backend dashboard
→ Ensure they match your actual deployment URLs

If search returns no results:
→ Verify Google Places API key is configured
→ Check that both Places API and Place Details API are enabled
→ Review edge function logs in backend dashboard

If saved leads don't appear:
→ Verify user is authenticated (check JWT token)
→ Check RLS policies are correctly configured
→ Review database logs for permission errors

Support:

- Documentation: https://docs.lovable.dev
- Community: Lovable Discord
- Backend Dashboard: Access via Lovable project settings
