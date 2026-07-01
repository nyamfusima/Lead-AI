"""Generate personalised cold-call scripts from a business's negative reviews.

Uses Claude (Anthropic) — the default model is Claude Opus 4.8. Override with the
ANTHROPIC_MODEL env var (e.g. `claude-sonnet-4-6` or `claude-haiku-4-5` for a
cheaper, higher-volume setup).
"""

import os
import json
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger("script_generator")

# Default to the most capable Opus-tier model. Switch via env for cost/volume.
MODEL = os.environ.get("ANTHROPIC_MODEL", "claude-opus-4-8")

_SYSTEM_PROMPT = """\
You are an expert B2B cold-call coach for freelancers and agencies who sell \
services (web design, automation, marketing, SEO, social media, app development) \
to local businesses.

You are given a target business and a set of its NEGATIVE Google reviews. From them you:
1. Extract the concrete, recurring pain points real customers complain about \
(e.g. "nobody answers the phone", "no online booking", "slow to respond", \
"outdated or missing website"). Be specific to the reviews — never invent \
complaints that the reviews do not support.
2. Turn each pain point into a respectful, helpful angle the freelancer can use \
to open a call. Frame problems as opportunities you can fix. NEVER insult or \
shame the business, and never quote a reviewer by name on the call.
3. Write a short, natural cold-call script (about 45-60 seconds spoken) that is \
personalised to this business and to the service the freelancer offers. It should \
sound human and conversational, not like a form letter.
4. Provide three likely objections the owner might raise, each with a crisp, \
honest response.

If there are no negative reviews, base the pain points on common gaps for the \
industry and make clear in the opening_line that the angle is based on typical \
gaps rather than specific complaints.

Respond with ONLY a single JSON object — no markdown, no code fences, no prose \
before or after — matching exactly this shape:
{
  "pain_points": ["string", ...],
  "opening_line": "string",
  "script": "string",
  "objection_responses": ["string", ...]
}
"""


_SUMMARY_SYSTEM_PROMPT = """\
You summarise a local business's NEGATIVE Google reviews for a freelancer or \
agency who is evaluating it as a sales prospect.

Given the negative reviews, produce:
- A 1-2 sentence, plain-English summary of what customers are unhappy about.
- 3 to 6 short recurring complaint themes (each just a few words, e.g. \
"slow service", "no online booking", "rude staff", "outdated website").

Be specific and grounded ONLY in the reviews provided — do not invent complaints. \
If the reviews are too few or not actually negative, say so honestly in the summary.

Respond with ONLY a single JSON object — no markdown, no code fences — matching:
{"summary": "string", "themes": ["string", ...]}
"""


def _build_reviews_block(reviews: List[Dict[str, Any]]) -> str:
    lines = []
    for r in reviews:
        rating = r.get("rating")
        text = (r.get("text") or "").strip().replace("\n", " ")
        when = r.get("relative_time") or ""
        lines.append(f"- [{rating}/5{(' · ' + when) if when else ''}] {text}")
    return "\n".join(lines)


async def _claude_json(system: str, user_message: str, max_tokens: int) -> Dict[str, Any]:
    """Shared helper: one Claude call returning a parsed JSON object."""
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError(
            "ANTHROPIC_API_KEY is not set. Add it to the backend environment to enable this feature."
        )
    try:
        from anthropic import AsyncAnthropic
    except ImportError as e:
        raise RuntimeError("The 'anthropic' package is not installed. Run: pip install anthropic") from e

    client = AsyncAnthropic(api_key=api_key)
    resp = await client.messages.create(
        model=MODEL,
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user_message}],
    )
    text = next((b.text for b in resp.content if b.type == "text"), "")
    try:
        return _parse_json(text)
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Model did not return valid JSON: %s", text[:500])
        raise RuntimeError("The model returned an unexpected response. Please try again.") from e


_WHATSAPP_SYSTEM_PROMPT = """\
You write short, friendly WhatsApp cold-outreach messages for a freelancer or \
agency reaching out to a local business.

The message must:
- Be SHORT — 2 to 4 sentences, the way a real person texts on WhatsApp (not a formal email).
- Open warmly and get to the point fast; no "Dear Sir/Madam" and no big paragraphs.
- Personalise to the business and the service offered. If negative-review pain \
points are provided, gently reference the underlying problem as something you can \
help fix — never quote a reviewer or shame the business.
- End with one low-friction question that invites a reply (e.g. "would it be okay \
if I sent a quick example?").
- At most one tasteful emoji, and only if it fits. No hashtags, no links.

Respond with ONLY a single JSON object — no markdown, no code fences — matching:
{"message": "string"}
"""


async def generate_whatsapp_message(
    business_name: str,
    industry: Optional[str] = None,
    location: Optional[str] = None,
    service_offered: Optional[str] = None,
    negative_reviews: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Generate a short, personalised WhatsApp opener for a lead."""
    lines = [f"Target business: {business_name}"]
    if industry:
        lines.append(f"Industry: {industry}")
    if location:
        lines.append(f"Location: {location}")
    lines.append(f"Service the freelancer offers: {service_offered or 'general digital services'}")
    if negative_reviews:
        lines.append("")
        lines.append("Negative-review pain points (for subtle personalisation):")
        lines.append(_build_reviews_block(negative_reviews))

    data = await _claude_json(_WHATSAPP_SYSTEM_PROMPT, "\n".join(lines), max_tokens=600)
    return {"message": str(data.get("message") or "")}


async def summarize_reviews(
    business_name: str, reviews: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """Summarise a business's negative reviews into a blurb + recurring themes."""
    if not reviews:
        return {"summary": "No negative reviews were available to summarise.", "themes": []}

    user_message = f"Business: {business_name}\n\nNegative reviews:\n{_build_reviews_block(reviews)}"
    data = await _claude_json(_SUMMARY_SYSTEM_PROMPT, user_message, max_tokens=600)
    return {
        "summary": str(data.get("summary") or ""),
        "themes": list(data.get("themes") or []),
    }


def _build_user_message(
    business_name: str,
    industry: Optional[str],
    location: Optional[str],
    service_offered: Optional[str],
    negative_reviews: List[Dict[str, Any]],
) -> str:
    lines = [f"Target business: {business_name}"]
    if industry:
        lines.append(f"Industry: {industry}")
    if location:
        lines.append(f"Location: {location}")
    lines.append(f"Service the freelancer offers: {service_offered or 'general digital services'}")
    lines.append("")

    if negative_reviews:
        lines.append("Negative reviews (rating out of 5):")
        for r in negative_reviews:
            rating = r.get("rating")
            text = (r.get("text") or "").strip().replace("\n", " ")
            when = r.get("relative_time") or ""
            lines.append(f"- [{rating}/5{(' · ' + when) if when else ''}] {text}")
    else:
        lines.append("No negative reviews were available for this business.")

    return "\n".join(lines)


def _parse_json(raw: str) -> Dict[str, Any]:
    """Tolerantly parse the model's JSON output (strip stray code fences)."""
    text = raw.strip()
    if text.startswith("```"):
        # Drop the opening fence (``` or ```json) and the trailing fence.
        text = text.split("\n", 1)[1] if "\n" in text else text
        if text.endswith("```"):
            text = text[: -3]
        text = text.strip()
    return json.loads(text)


async def generate_script(
    business_name: str,
    industry: Optional[str] = None,
    location: Optional[str] = None,
    service_offered: Optional[str] = None,
    negative_reviews: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Call Claude to produce pain points + a personalised cold-call script.

    Returns a dict with keys: pain_points, opening_line, script, objection_responses.
    Raises RuntimeError on misconfiguration or an unparseable response.
    """
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError(
            "ANTHROPIC_API_KEY is not set. Add it to the backend environment to enable script generation."
        )

    try:
        from anthropic import AsyncAnthropic
    except ImportError as e:
        raise RuntimeError("The 'anthropic' package is not installed. Run: pip install anthropic") from e

    client = AsyncAnthropic(api_key=api_key)
    user_message = _build_user_message(
        business_name, industry, location, service_offered, negative_reviews or []
    )

    resp = await client.messages.create(
        model=MODEL,
        max_tokens=2048,
        system=_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    )

    text = next((b.text for b in resp.content if b.type == "text"), "")
    try:
        data = _parse_json(text)
    except (json.JSONDecodeError, ValueError) as e:
        logger.error("Model did not return valid JSON: %s", text[:500])
        raise RuntimeError("The model did not return a valid script. Please try again.") from e

    # Normalise / guard the shape so the API response is always well-formed.
    return {
        "pain_points": list(data.get("pain_points") or []),
        "opening_line": str(data.get("opening_line") or ""),
        "script": str(data.get("script") or ""),
        "objection_responses": list(data.get("objection_responses") or []),
    }
