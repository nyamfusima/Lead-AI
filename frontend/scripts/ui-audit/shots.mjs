// Shot list + LOCAL-ONLY fixtures for the UI audit harness (see shoot.mjs).
// Every business below is fictional sample data used only for screenshots.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function supabaseRef() {
  try {
    const env = readFileSync(path.join(here, "../../.env"), "utf8");
    const url = env.match(/VITE_SUPABASE_URL\s*=\s*"?([^"\n]+)"?/)?.[1] ?? "";
    return new URL(url).hostname.split(".")[0];
  } catch {
    return "localhost";
  }
}

const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

export function fixtureSession() {
  const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
  const user = {
    id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated",
    email: "demo@autoreach.test", app_metadata: { provider: "email" },
    user_metadata: { full_name: "Demo User" }, created_at: new Date().toISOString(),
  };
  return {
    access_token: `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ sub: user.id, exp, role: "authenticated" })}.fixture`,
    token_type: "bearer", expires_in: 86400, expires_at: exp, refresh_token: "fixture-refresh", user,
  };
}

const names = [
  ["Harbourline Plumbing Co.", 4.8, 212, true, "hello@harbourline.example"],
  ["Northgate Drain Masters", 4.1, 88, false, null],
  ["Bluewater Pipe & Geyser", 3.4, 41, true, null],
  ["Kestrel Plumbing Services", 4.6, 156, true, "info@kestrel.example"],
  ["Oakridge Leak Detection", 2.7, 19, false, null],
  ["Summit Hot Water Repairs", 4.9, 301, true, "team@summit.example"],
  ["Lantern Bay Plumbers", 3.9, 64, false, null],
  ["Copperleaf Bathrooms", 4.3, 97, true, null],
  ["Riverside Emergency Plumbing", 4.0, 133, false, null],
  ["Atlas Pipeworks", 4.7, 58, true, "office@atlaspipe.example"],
  ["Meridian Gas & Plumbing", 3.1, 27, false, null],
  ["Foxglove Drainage", 4.4, 72, true, null],
];

export const FIXTURE_SEARCH = {
  count: names.length,
  results: names.map(([n, rating, reviews, site, email], i) => ({
    place_id: `fixture-${i}`,
    business_name: n,
    address: `${10 + i * 7} Sample Street, Example City`,
    phone: `021 555 01${String(i).padStart(2, "0")}`,
    phone_intl: `+27 21 555 01${String(i).padStart(2, "0")}`,
    website: site ? `https://www.${n.split(" ")[0].toLowerCase()}.example` : null,
    email,
    has_website: site,
    rating,
    review_count: reviews,
  })),
};

const day = 86400000;
const statuses = ["new", "new", "contacted", "contacted", "proposal", "won", "new", "lost"];
function savedLeads() {
  return FIXTURE_SEARCH.results.slice(0, 8).map((b, i) => ({
    id: `fixture-saved-${i}`,
    name: b.business_name, address: b.address, phone: b.phone, phoneIntl: b.phone_intl,
    website: b.website, email: b.email, hasWebsite: b.has_website, rating: b.rating,
    reviewCount: b.review_count, placeId: b.place_id,
    savedAt: new Date(Date.now() - (i * 0.9 + 0.2) * day).toISOString(),
    industry: "plumbers", location: "Example City", status: statuses[i],
  }));
}
function searchHistory() {
  const q = [["plumbers", "Example City", 12], ["dentists", "Sample Town", 18], ["salons", "Example City", 9],
    ["electricians", "Testville", 15], ["restaurants", "Sample Town", 20], ["plumbers", "Testville", 11]];
  return q.map(([industry, location, count], i) => ({
    id: `fixture-search-${i}`, industry, location, count, noWebsite: Math.round(count * 0.35),
    status: "ok", at: new Date(Date.now() - (i * 1.1 + 0.1) * day).toISOString(),
  }));
}

export function seedLocalStorage() {
  return {
    [`sb-${supabaseRef()}-auth-token`]: JSON.stringify(fixtureSession()),
    autoreach_saved_leads: JSON.stringify(savedLeads()),
    autoreach_search_history: JSON.stringify(searchHistory()),
    ar_referral_toast_at: String(Date.now()),
  };
}

// Helpers injected into page steps.
const setInputs = (industry, location) => `(() => {
  const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const inputs = [...document.querySelectorAll('form input')].filter(i => i.offsetParent);
  set(inputs[0], ${JSON.stringify(industry)}); set(inputs[1], ${JSON.stringify(location)});
})()`;
const submit = `(() => { const f = [...document.querySelectorAll('form')].find(f => f.offsetParent); f.requestSubmit(); })()`;
const clickText = (t) => `(() => { const el = [...document.querySelectorAll('button,a')].find(e => e.offsetParent && e.textContent.trim().includes(${JSON.stringify(t)})); if (!el) throw new Error('no ${t}'); el.click(); })()`;

const D = { width: 1440, height: 900 };
const M = { width: 390, height: 844 };
const ui = process.env.UI_PHASE ?? "after"; // "before" uses the old in-state tabs

const view = (v) => (ui === "before" ? "/dashboard" : `/dashboard?view=${v}`);
const beforeTab = (label) => (ui === "before" ? [clickText(label), 800] : []);

export const SHOTS = [
  { name: "desktop/01-landing", path: "/", ...D, fullPage: true, wait: 2500 },
  { name: "mobile/01-landing", path: "/", ...M, fullPage: true, wait: 2500 },
  { name: "desktop/02-login", path: "/login", ...D },
  { name: "desktop/02b-signup", path: "/login?signup=1", ...D },
  { name: "mobile/02-login", path: "/login", ...M },
  { name: "desktop/03-dashboard-overview", path: view("overview"), ...D, auth: true, wait: 3200 },
  { name: "desktop/04-find-leads-form", path: view("find"), ...D, auth: true, steps: beforeTab("Search Leads") },
  { name: "desktop/05-find-leads-results", path: view("find"), ...D, auth: true, fullPage: true,
    steps: [...beforeTab("Search Leads"), setInputs("plumbers", "Example City"), submit, 2500] },
  { name: "desktop/05b-find-leads-failure", path: view("find"), ...D, auth: true, searchMode: "fail",
    steps: [...beforeTab("Search Leads"), setInputs("plumbers", "Example City"), submit, 2000] },
  { name: "desktop/06-prospects", path: view("prospects"), ...D, auth: true, steps: beforeTab("Saved Leads") },
  { name: "desktop/07-pipeline", path: view("pipeline"), ...D, auth: true },
  { name: "desktop/08-outreach", path: view("outreach"), ...D, auth: true },
  { name: "desktop/09-analytics", path: view("analytics"), ...D, auth: true, wait: 3200 },
  { name: "desktop/10-sidebar-collapsed", path: view("overview"), ...D, auth: true, wait: 3000,
    storage: { autoreach_sidebar_collapsed: "1" } },
  { name: "mobile/11-dashboard", path: view("overview"), ...M, auth: true, fullPage: true, wait: 3200 },
  { name: "mobile/12-find-leads", path: view("find"), ...M, auth: true, fullPage: true,
    steps: [...beforeTab("Search Leads"), setInputs("plumbers", "Example City"), submit, 2500] },
  { name: "mobile/13-prospects", path: view("prospects"), ...M, auth: true, fullPage: true, steps: beforeTab("Saved Leads") },
  { name: "tablet/14-dashboard-768", path: view("overview"), width: 768, height: 1024, auth: true, wait: 3200 },
  { name: "tablet/15-dashboard-1024", path: view("overview"), width: 1024, height: 768, auth: true, wait: 3200 },
  { name: "desktop/16-dashboard-1280", path: view("find"), width: 1280, height: 800, auth: true,
    steps: [setInputs("plumbers", "Example City"), submit, 2500] },
  { name: "mobile/17-dashboard-360", path: view("overview"), width: 360, height: 740, auth: true, wait: 3200 },
  { name: "desktop/18-not-found", path: "/does-not-exist", ...D },
];
