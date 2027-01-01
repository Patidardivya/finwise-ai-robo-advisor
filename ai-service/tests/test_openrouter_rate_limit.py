import json
import unittest

from email.message import Message
from io import BytesIO
from threading import Lock
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError

from app.mentor import MentorRequest

from app.openrouter import (
    OPENROUTER_URL,
    OpenRouterConfig,
    OpenRouterError,
    request_openrouter,
    retry_delay,
)


class OpenRouterRateLimitTests(unittest.TestCase):

    def setUp(self):
        self.config = OpenRouterConfig(
            api_key="test-key",
            model="z-ai/glm-5.3:free",
        )

        self.request = MentorRequest(messages=[
            {
                "role": "user",
                "content": "Explain budgeting.",
            }
        ])

        self.lock = Lock()

        for patcher in [
            patch("app.openrouter._cooldown_until", 0.0),
            patch("app.openrouter._request_lock", self.lock),
        ]:
            patcher.start()
            self.addCleanup(patcher.stop)

    def http_error(self, status, retry_after=None):
        headers = Message()

        if retry_after is not None:
            headers["Retry-After"] = retry_after

        return HTTPError(
            OPENROUTER_URL,
            status,
            "Provider error",
            headers,
            BytesIO(b"{}"),
        )

    def success_response(self):
        response = MagicMock()
        response.headers = Message()
        response.headers["Content-Type"] = "application/json"

        response.read.return_value = json.dumps({
            "choices": [{
                "finish_reason": "stop",
                "message": {
                    "content": "A budget is a financial plan."
                }
            }]
        }).encode("utf-8")

        response.__enter__.return_value = response
        return response

    def test_retry_delay_is_bounded(self):
        for header, expected in [
            ("5", 15),
            ("60", 60),
            ("120", 120),
            ("1000000", 86400),
            ("0", 15),
            ("-1", 15),
            ("invalid", 30),
            (None, 30),
        ]:
            with self.subTest(header=header):
                self.assertEqual(retry_delay(header), expected)

    @patch("app.openrouter.monotonic")
    @patch("app.openrouter.build_opener")
    def test_rate_limit_prevents_requests_until_cooldown_ends(
        self, build_opener, clock
    ):
        clock.return_value = 100.0

        opener = build_opener.return_value

        opener.open.side_effect = [
            self.http_error(429, "5"),
            self.success_response(),
        ]

        with self.assertRaises(OpenRouterError):
            request_openrouter(self.config, self.request)

        self.assertEqual(opener.open.call_count, 1)

        clock.return_value = 110.0

        with self.assertRaisesRegex(OpenRouterError, "cooling down"):
            request_openrouter(self.config, self.request)

        self.assertEqual(opener.open.call_count, 1)

        clock.return_value = 115.0

        result = request_openrouter(self.config, self.request)

        self.assertEqual(result, "A budget is a financial plan.")
        self.assertEqual(opener.open.call_count, 2)

    @patch("app.openrouter.build_opener")
    def test_busy_provider_does_not_send_another_request(
        self, build_opener
    ):
        self.lock.acquire()

        try:
            with self.assertRaisesRegex(OpenRouterError, "busy"):
                request_openrouter(self.config, self.request)

            build_opener.assert_not_called()

        finally:
            self.lock.release()

    @patch("app.openrouter.build_opener")
    def test_non_rate_limit_errors_do_not_trigger_cooldown(
        self, build_opener
    ):
        opener = build_opener.return_value

        opener.open.side_effect = [
            self.http_error(400),
            self.success_response(),
        ]

        with self.assertRaises(OpenRouterError):
            request_openrouter(self.config, self.request)

        result = request_openrouter(self.config, self.request)

        self.assertEqual(result, "A budget is a financial plan.")
        self.assertEqual(opener.open.call_count, 2)


if __name__ == "__main__":
    unittest.main()
