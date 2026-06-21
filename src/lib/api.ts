// Base URL for the FastAPI backend.
//
// In production the frontend is served from the same origin as the API —
// Vercel rewrites `/search` (and `/webhook/export`) to the Python function —
// so this should be an EMPTY string and requests go to the relative `/search`
// path. For local dev, set `VITE_API_URL=http://localhost:8000` in `.env`.
//
// The value is sanitized defensively: a misconfigured env var such as `" "`
// (quotes accidentally typed into the Vercel dashboard) or one with stray
// whitespace would otherwise produce a malformed request URL like `" "/search`
// that never matches the rewrite — making every search fail in production.
export const API_URL = (import.meta.env.VITE_API_URL ?? "")
  .trim()
  .replace(/^['"]+|['"]+$/g, "") // strip stray surrounding quotes
  .trim()
  .replace(/\/+$/, ""); // strip trailing slash(es)
