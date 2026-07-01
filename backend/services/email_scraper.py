import re
import asyncio
import logging
import httpx
from urllib.parse import urljoin
from typing import Optional

logger = logging.getLogger("email_scraper")

EMAIL_RE = re.compile(r'[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}')
MAILTO_RE = re.compile(r'mailto:([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})', re.IGNORECASE)

# Platform/CDN domains that show up in source code but are never real contact emails
_NOISE_DOMAINS = {
    "sentry.io", "wixpress.com", "squarespace.com", "wordpress.com",
    "cloudflare.com", "google.com", "googleapis.com", "facebook.com",
    "instagram.com", "twitter.com", "example.com", "domain.com",
    "yourdomain.com", "amazonaws.com", "shopify.com", "mailchimp.com",
    "sendgrid.net", "w3.org", "schema.org", "jquery.com", "cdn.com",
    "bootstrapcdn.com", "fontawesome.com", "gravatar.com", "akismet.com",
    "wpengine.com", "weebly.com", "godaddy.com", "namecheap.com",
}

_NOISE_PREFIXES = {"noreply", "no-reply", "donotreply", "do-not-reply", "mailer", "bounce"}

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml",
    "Accept-Language": "en-US,en;q=0.9",
}


def _is_valid(email: str) -> bool:
    email = email.lower()
    local, _, domain = email.partition("@")
    if not local or not domain or "." not in domain:
        return False
    if len(local) < 2 or len(email) > 254:
        return False
    root = ".".join(domain.split(".")[-2:])
    if root in _NOISE_DOMAINS or domain in _NOISE_DOMAINS:
        return False
    if any(local.startswith(p) for p in _NOISE_PREFIXES):
        return False
    return True


def _extract(html: str) -> Optional[str]:
    # Prefer mailto: — most reliable signal
    for m in MAILTO_RE.findall(html):
        if _is_valid(m):
            return m.lower()
    # Fall back to plain-text email pattern
    for m in EMAIL_RE.findall(html):
        if _is_valid(m):
            return m.lower()
    return None


async def _scrape_one(client: httpx.AsyncClient, website: str) -> Optional[str]:
    if not website:
        return None
    if not website.startswith("http"):
        website = "https://" + website

    # Homepage + the two most common contact pages — balances coverage vs speed.
    for path in ("", "/contact", "/contact-us"):
        url = website if path == "" else urljoin(website, path)
        try:
            r = await client.get(url, timeout=5, follow_redirects=True)
            if r.status_code == 200:
                email = _extract(r.text)
                if email:
                    return email
        except Exception:
            continue
    return None


async def scrape_emails_bulk(
    websites: list,
    per_site_timeout: float = 8.0,
    overall_timeout: float = 16.0,
) -> list:
    """Scrape emails for a list of website URLs concurrently.

    Returns a list the same length as `websites` (None where no email was found
    or the site didn't finish in time). Two safety nets keep this from stalling a
    search: a per-site deadline, and a hard overall deadline after which any
    still-running sites are abandoned (their slot stays None).
    """
    results: list = [None] * len(websites)
    indexed = [(i, w) for i, w in enumerate(websites) if w]
    if not indexed:
        return results

    async with httpx.AsyncClient(headers=_HEADERS, verify=False, timeout=6.0) as client:
        async def run(i: int, website: str) -> None:
            try:
                results[i] = await asyncio.wait_for(_scrape_one(client, website), timeout=per_site_timeout)
            except Exception:
                results[i] = None

        tasks = [asyncio.create_task(run(i, w)) for i, w in indexed]
        _done, pending = await asyncio.wait(tasks, timeout=overall_timeout)
        for t in pending:
            t.cancel()
        if pending:
            await asyncio.gather(*pending, return_exceptions=True)

    return results
