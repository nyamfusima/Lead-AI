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
let resolved = (import.meta.env.VITE_API_URL ?? "")
  .trim()
  .replace(/^['"]+|['"]+$/g, "") // strip stray surrounding quotes
  .trim()
  .replace(/\/+$/, ""); // strip trailing slash(es)

// Safety net for a common Vercel misconfiguration: a `localhost` API URL baked
// into a build that is then served from a real domain. In that case the browser
// would try to reach the *visitor's* machine (and it's blocked as mixed content
// on HTTPS), so every request fails. If we're not actually on localhost, ignore
// the localhost value and fall back to same-origin relative requests — which the
// platform rewrites to the backend.
if (typeof window !== "undefined" && /localhost|127\.0\.0\.1/.test(resolved)) {
  const host = window.location.hostname;
  const onLocalhost = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  if (!onLocalhost) resolved = "";
}

export const API_URL = resolved;
