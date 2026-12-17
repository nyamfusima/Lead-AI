"""Search reliability tests — no network, stdlib unittest only.

Run from the repo root:
    .venv/Scripts/python.exe -m unittest discover -s backend/tests -t .
"""
import asyncio
import os
import unittest
from unittest import mock

import httpx

os.environ.setdefault("GOOGLE_PLACES_API_KEY", "test-key")

from backend.services import google_places as gp  # noqa: E402
from backend.routers import search as search_router  # noqa: E402


def _transport(handler):
    real = httpx.AsyncClient

    def factory(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return real(*args, **kwargs)

    return factory


def _run(coro):
    return asyncio.run(coro)


def _place(i):
    return {"place_id": f"p{i}", "name": f"Biz {i}", "formatted_address": f"{i} Road"}


class TextSearchStatusTests(unittest.TestCase):
    def setUp(self):
        self.key = mock.patch.object(gp, "API_KEY", "test-key")
        self.key.start()

    def tearDown(self):
        self.key.stop()

    def _search_with(self, handler):
        with mock.patch.object(gp.httpx, "AsyncClient", _transport(handler)):
            return _run(gp.text_search_with_meta("plumbers", "Cape Town"))

    def test_request_denied_raises_instead_of_empty_success(self):
        handler = lambda req: httpx.Response(200, json={"status": "REQUEST_DENIED", "results": []})
        with self.assertRaises(gp.PlacesError) as ctx:
            self._search_with(handler)
        self.assertEqual(ctx.exception.kind, "denied")

    def test_over_query_limit_is_rate_limited(self):
        handler = lambda req: httpx.Response(200, json={"status": "OVER_QUERY_LIMIT", "results": []})
        with self.assertRaises(gp.PlacesError) as ctx:
            self._search_with(handler)
        self.assertEqual(ctx.exception.kind, "rate_limited")

    def test_http_500_everywhere_raises_upstream(self):
        with self.assertRaises(gp.PlacesError) as ctx:
            self._search_with(lambda req: httpx.Response(500))
        self.assertEqual(ctx.exception.kind, "upstream")

    def test_timeout_everywhere_raises_timeout(self):
        def handler(req):
            raise httpx.ReadTimeout("slow", request=req)

        with self.assertRaises(gp.PlacesError) as ctx:
            self._search_with(handler)
        self.assertEqual(ctx.exception.kind, "timeout")

    def test_zero_results_is_a_genuine_empty_success(self):
        results, warnings = self._search_with(lambda req: httpx.Response(200, json={"status": "ZERO_RESULTS", "results": []}))
        self.assertEqual(results, [])
        self.assertEqual(warnings, [])

    def test_partial_failure_returns_results_with_warning(self):
        calls = {"n": 0}

        def handler(req):
            calls["n"] += 1
            if calls["n"] == 1:
                return httpx.Response(200, json={"status": "OK", "results": [_place(1), _place(2)]})
            return httpx.Response(500)

        results, warnings = self._search_with(handler)
        self.assertEqual([r["place_id"] for r in results], ["p1", "p2"])
        self.assertEqual(len(warnings), 1)
        self.assertIn("3 of 4", warnings[0])

    def test_PlacesError_is_still_a_RuntimeError(self):
        self.assertTrue(issubclass(gp.PlacesError, RuntimeError))


class DetailsConcurrencyTests(unittest.TestCase):
    def test_details_are_capped_and_failures_reported(self):
        in_flight = {"now": 0, "peak": 0}

        async def fake_text(industry, location, limit=40):
            return [_place(i) for i in range(25)], []

        async def fake_details(client, place_id):
            in_flight["now"] += 1
            in_flight["peak"] = max(in_flight["peak"], in_flight["now"])
            await asyncio.sleep(0.01)
            in_flight["now"] -= 1
            return {} if place_id == "p3" else {"name": place_id, "website": None}

        async def fake_emails(websites):
            return [None] * len(websites)

        with mock.patch.object(gp, "text_search_with_meta", fake_text), \
             mock.patch.object(gp, "place_details", fake_details), \
             mock.patch.object(gp, "scrape_emails_bulk", fake_emails):
            businesses, warnings = _run(gp.search_businesses_with_meta("a", "b"))

        self.assertEqual(len(businesses), 25)
        self.assertLessEqual(in_flight["peak"], gp.DETAILS_CONCURRENCY)
        self.assertEqual(len(warnings), 1)
        self.assertIn("1 of 25", warnings[0])


class SearchEndpointTests(unittest.TestCase):
    def _call(self, side_effect=None, result=None):
        async def fake(industry, location, limit=40):
            if side_effect:
                raise side_effect
            return result

        with mock.patch.object(search_router, "search_businesses_with_meta", fake):
            return _run(search_router.search(industry="x", location="y", limit=40, _user={}))

    def test_rate_limit_maps_to_429(self):
        with self.assertRaises(search_router.HTTPException) as ctx:
            self._call(side_effect=gp.PlacesError("rate_limited", "slow down"))
        self.assertEqual(ctx.exception.status_code, 429)

    def test_timeout_maps_to_504(self):
        with self.assertRaises(search_router.HTTPException) as ctx:
            self._call(side_effect=gp.PlacesError("timeout", "slow"))
        self.assertEqual(ctx.exception.status_code, 504)

    def test_denied_maps_to_502(self):
        with self.assertRaises(search_router.HTTPException) as ctx:
            self._call(side_effect=gp.PlacesError("denied", "bad key"))
        self.assertEqual(ctx.exception.status_code, 502)

    def test_partial_flag_is_set_from_warnings(self):
        biz = {"business_name": "A", "has_website": False}
        resp = self._call(result=([biz], ["some failed"]))
        self.assertTrue(resp.partial)
        self.assertEqual(resp.count, 1)

    def test_full_success_is_not_partial(self):
        resp = self._call(result=([], []))
        self.assertFalse(resp.partial)
        self.assertEqual(resp.warnings, [])


if __name__ == "__main__":
    unittest.main()
