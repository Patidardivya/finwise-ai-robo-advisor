import unittest

from email.message import Message
from io import BytesIO
from threading import Lock
from unittest.mock import patch
from urllib.error import HTTPError

from app.mentor_hybrid import (
    HybridMentorRequest,
    answer_hybrid_question,
)

from app.openrouter import (
    OPENROUTER_URL,
    OpenRouterConfig,
    OpenRouterError,
    request_openrouter,
)


class MentorObservabilityTests(unittest.TestCase):

    def test_private_input_is_not_logged(self):
        private_text = "My bank account number is 1234567890."

        request = HybridMentorRequest(
            allowExternalAi=True,
            messages=[
                {"role": "user", "content": private_text}
            ],
        )

        with self.assertLogs("uvicorn.error", level="INFO") as logs:
            with patch("app.mentor_hybrid.request_openrouter") as provider:
                reply = answer_hybrid_question(request)

                provider.assert_not_called()

        output = "\n".join(logs.output)

        self.assertEqual(reply.engineVersion, "mentor-rules-v1")
        self.assertIn("reason=policy_block", output)
        self.assertNotIn(private_text, output)
        self.assertNotIn("1234567890", output)

    def test_successful_reply_and_key_are_not_logged(self):
        config = OpenRouterConfig(api_key="synthetic-test-credential")

        question = "Explain budgeting."
        answer = "A budget is a plan for spending and saving."

        request = HybridMentorRequest(
            allowExternalAi=True,
            messages=[
                {"role": "user", "content": question}
            ],
        )

        with self.assertLogs("uvicorn.error", level="INFO") as logs:
            with patch(
                "app.mentor_hybrid.load_openrouter_config",
                return_value=config,
            ):
                with patch(
                    "app.mentor_hybrid.request_openrouter",
                    return_value=answer,
                ):
                    reply = answer_hybrid_question(request)

        output = "\n".join(logs.output)

        self.assertEqual(reply.engineVersion, "mentor-openrouter-v1")
        self.assertIn("reason=provider_success", output)
        self.assertNotIn(config.api_key, output)
        self.assertNotIn(question, output)
        self.assertNotIn(answer, output)

    def test_provider_exception_details_are_not_logged(self):
        marker = "PRIVATE_PROVIDER_ERROR_DETAILS"

        config = OpenRouterConfig(api_key="synthetic-test-credential")

        request = HybridMentorRequest(
            allowExternalAi=True,
            messages=[
                {"role": "user", "content": "Explain budgeting."}
            ],
        )

        with self.assertLogs("uvicorn.error", level="INFO") as logs:
            with patch(
                "app.mentor_hybrid.load_openrouter_config",
                return_value=config,
            ):
                with patch(
                    "app.mentor_hybrid.request_openrouter",
                    side_effect=OpenRouterError(marker),
                ):
                    reply = answer_hybrid_question(request)

        output = "\n".join(logs.output)

        self.assertEqual(reply.engineVersion, "mentor-rules-v1")
        self.assertIn("reason=provider_failure", output)
        self.assertNotIn(marker, output)
        self.assertNotIn(config.api_key, output)

    def test_rate_limit_logs_status_without_private_details(self):
        config = OpenRouterConfig(api_key="synthetic-test-credential")

        request = HybridMentorRequest(
            allowExternalAi=True,
            messages=[
                {"role": "user", "content": "Explain budgeting."}
            ],
        )

        headers = Message()
        headers["Retry-After"] = "5"

        error = HTTPError(
            OPENROUTER_URL,
            429,
            "PRIVATE_PROVIDER_MESSAGE",
            headers,
            BytesIO(b"PRIVATE_PROVIDER_BODY"),
        )

        with self.assertLogs("uvicorn.error", level="INFO") as logs:
            with patch("app.openrouter._request_lock", Lock()):
                with patch("app.openrouter._cooldown_until", 0.0):
                    with patch("app.openrouter.build_opener") as opener:
                        opener.return_value.open.side_effect = error

                        with self.assertRaises(OpenRouterError):
                            request_openrouter(config, request)

        output = "\n".join(logs.output)

        self.assertIn("status=429", output)
        self.assertNotIn("PRIVATE_PROVIDER_MESSAGE", output)
        self.assertNotIn("PRIVATE_PROVIDER_BODY", output)
        self.assertNotIn(config.api_key, output)


if __name__ == "__main__":
    unittest.main()
