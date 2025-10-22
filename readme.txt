Leads AI Backend (Lovable Cloud)
---------------------------------

Description:
This backend powers the Leads AI web app — it searches for local businesses 
based on industry and location, checks if they have websites, and returns 
their contact information (name, phone, address, website).

Tech Stack:
- React + TypeScript (Frontend)
- Lovable Cloud Edge Functions (Backend)
- Google Places API

Backend Endpoint:
/search?industry=plumbers&location=Cape+Town

→ Returns a list of businesses (name, phone, address, website, has_website)

How It Works:

1. The backend is powered by Lovable Cloud Edge Functions
2. The /search endpoint accepts industry and location as query parameters
3. It calls Google Places Text Search API to find businesses
4. For each business, it fetches details using Place Details API
5. Returns formatted JSON with business information and website status

Setup Instructions:

✅ Backend is already set up and deployed automatically
✅ Google API key is securely stored in Lovable Cloud secrets
✅ CORS is configured to allow frontend access
✅ The /search endpoint is public (no authentication required)

Frontend Integration:

The frontend automatically calls the backend using:
- Lovable Cloud's built-in Supabase client
- Direct fetch to the edge function endpoint
- Results are displayed in a responsive table
- CSV export functionality included

Google API Configuration:

You need to enable these APIs in Google Cloud Console:
1. Places API (for text search)
2. Place Details API (for business information)

The API key is stored securely in Lovable Cloud secrets as GOOGLE_PLACES_API_KEY

Features:

✅ Real-time business search
✅ Website status detection
✅ Phone number and address extraction
✅ Up to 20 results per search
✅ Error handling and logging
✅ CORS enabled for web access

Notes:

- The backend is serverless and scales automatically
- Edge functions are deployed automatically with code changes
- Logs are available in the Lovable Cloud dashboard
- No external hosting required - everything runs on Lovable Cloud
