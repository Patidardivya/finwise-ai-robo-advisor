import json
import unittest
from email.message import Message
from unittest.mock import MagicMock, patch
from urllib.error import URLError

from app.mentor import MentorRequest
from app.openrouter import (
    MAX_RESPONSE_BYTES,
    OPENROUTER_URL,
    REQUEST_TIMEOUT_SECONDS,
    OpenRouterConfig,
    OpenRouterError,
    build_openrouter_payload,
    load_openrouter_config,
    parse_openrouter_response,
    request_openrouter,
)


class OpenRouterTests(unittest.TestCase):

    def setUp(self):
        self.config = OpenRouterConfig(
            api_key="test-api-key",
            model="openrouter/free",
        )

        self.conversation = MentorRequest(messages=[
            {
                "role": "user",
                "content": "What is budgeting?",
            },
            {
                "role": "assistant",
                "content": "A budget is a financial plan.",
            },
            {
                "role": "user",
                "content": "Explain with an example.",
            },
        ])

    def response_data(self, content="A budget is a spending plan."):
        return {
            "choices": [{
                "finish_reason": "stop",
                "message": {
                    "role": "assistant",
                    "content": content,
                },
            }],
        }

    def mock_response(self, raw, content_type="application/json"):
        response = MagicMock()
        response.headers = Message()
        response.headers["Content-Type"] = content_type
        response.read.return_value = raw
        response.__enter__.return_value = response
        return response

    def test_provider_disabled_by_default(self):
        with patch.dict("os.environ", {}, clear=True):
            self.assertIsNone(load_openrouter_config())

    def test_disabled_provider_does_not_use_existing_key(self):
        with patch.dict("os.environ", {
            "OPENROUTER_API_KEY": "test-key",
        }, clear=True):
            self.assertIsNone(load_openrouter_config())

    def test_missing_api_key_rejected(self):
        with patch.dict("os.environ", {
            "FINWISE_OPENROUTER_ENABLED": "1",
        }, clear=True):
            self.assertIsNone(load_openrouter_config())

    def test_valid_configuration(self):
        with patch.dict("os.environ", {
            "FINWISE_OPENROUTER_ENABLED": "1",
            "OPENROUTER_API_KEY": "test-key",
        }, clear=True):
            result = load_openrouter_config()
            self.assertIsNotNone(result)
            self.assertEqual(result.model, "openrouter/free")

    def test_paid_models_rejected(self):
        with patch.dict("os.environ", {
            "FINWISE_OPENROUTER_ENABLED": "1",
            "OPENROUTER_API_KEY": "test-key",
            "OPENROUTER_MODEL": "provider/paid-model",
        }, clear=True):
            self.assertIsNone(load_openrouter_config())

    def test_explicit_free_model_accepted(self):
        with patch.dict("os.environ", {
            "FINWISE_OPENROUTER_ENABLED": "1",
            "OPENROUTER_API_KEY": "test-key",
            "OPENROUTER_MODEL": "provider/model:free",
        }, clear=True):
            self.assertEqual(
                load_openrouter_config().model,
                "provider/model:free",
            )

    def test_invalid_api_keys_rejected(self):
        for key in ["", "test key", "x" * 257]:
            with self.subTest(key_length=len(key)):
                with patch.dict("os.environ", {
                    "FINWISE_OPENROUTER_ENABLED": "1",
                    "OPENROUTER_API_KEY": key,
                }, clear=True):
                    self.assertIsNone(load_openrouter_config())

    def test_api_key_hidden_from_configuration_repr(self):
        self.assertNotIn(
            self.config.api_key,
            repr(self.config),
        )

    def test_payload_preserves_conversation_context(self):
        payload = build_openrouter_payload(
            self.config,
            self.conversation,
        )

        self.assertEqual(payload["model"], "openrouter/free")
        self.assertEqual(payload["messages"][0]["role"], "system")
        self.assertEqual(len(payload["messages"]), 4)
        self.assertEqual(
            payload["messages"][-1]["content"],
            "Explain with an example.",
        )

    def test_payload_contains_privacy_controls(self):
        payload = build_openrouter_payload(
            self.config,
            self.conversation,
        )

        self.assertEqual(
            payload["provider"]["data_collection"],
            "deny",
        )
        self.assertTrue(payload["provider"]["zdr"])
        self.assertFalse(payload["stream"])
        self.assertEqual(payload["max_tokens"], 400)

        self.assertNotIn(
            self.config.api_key,
            json.dumps(payload),
        )

    def test_glm_reasoning_configuration(self):
        config = OpenRouterConfig(
            api_key="test-key",
            model="z-ai/glm-5.3:free",
        )

        payload = build_openrouter_payload(
            config,
            self.conversation,
        )

        self.assertEqual(payload["max_tokens"], 1600)
        self.assertEqual(payload["reasoning"]["effort"], "low")
        self.assertTrue(payload["reasoning"]["exclude"])
        self.assertTrue(payload["provider"]["zdr"])
        self.assertEqual(payload["provider"]["data_collection"], "deny")

    def test_valid_response_is_preserved(self):
        result = parse_openrouter_response(
            self.response_data("  Hello from FinWise.  ")
        )

        self.assertEqual(result, "Hello from FinWise.")

    def test_invalid_response_content_rejected(self):
        for content in ["", "   ", None, 123, "x" * 1201]:
            with self.subTest(content_type=type(content)):
                with self.assertRaises(OpenRouterError):
                    parse_openrouter_response(
                        self.response_data(content)
                    )

    def test_incomplete_responses_rejected(self):
        for reason in ["length", "content_filter", None]:
            data = self.response_data()
            data["choices"][0]["finish_reason"] = reason

            with self.assertRaises(OpenRouterError):
                parse_openrouter_response(data)

    def test_malformed_responses_rejected(self):
        for data in [
            None,
            [],
            {},
            {"choices": []},
            {"choices": None},
            {"choices": [{}]},
            {"error": "Unavailable"},
        ]:
            with self.assertRaises(OpenRouterError):
                parse_openrouter_response(data)

    @patch("app.openrouter.build_opener")
    def test_successful_provider_request(self, build_opener):
        opener = build_opener.return_value

        opener.open.return_value = self.mock_response(
            json.dumps(self.response_data()).encode("utf-8")
        )

        result = request_openrouter(
            self.config,
            self.conversation,
        )

        self.assertEqual(
            result,
            "A budget is a spending plan.",
        )

        args, kwargs = opener.open.call_args
        request = args[0]

        self.assertEqual(request.full_url, OPENROUTER_URL)
        self.assertEqual(request.get_method(), "POST")
        self.assertEqual(
            request.get_header("Authorization"),
            "Bearer test-api-key",
        )

        self.assertEqual(
            kwargs["timeout"],
            REQUEST_TIMEOUT_SECONDS,
        )

    @patch("app.openrouter.build_opener")
    def test_network_failure_handled(self, build_opener):
        build_opener.return_value.open.side_effect = URLError(
            "Provider unavailable"
        )

        with self.assertRaises(OpenRouterError):
            request_openrouter(
                self.config,
                self.conversation,
            )

    @patch("app.openrouter.build_opener")
    def test_timeout_handled(self, build_opener):
        build_opener.return_value.open.side_effect = TimeoutError()

        with self.assertRaises(OpenRouterError):
            request_openrouter(
                self.config,
                self.conversation,
            )

    @patch("app.openrouter.build_opener")
    def test_oversized_provider_response_rejected(self, build_opener):
        build_opener.return_value.open.return_value = (
            self.mock_response(b"x" * (MAX_RESPONSE_BYTES + 1))
        )

        with self.assertRaises(OpenRouterError):
            request_openrouter(
                self.config,
                self.conversation,
            )

    @patch("app.openrouter.build_opener")
    def test_invalid_content_type_rejected(self, build_opener):
        build_opener.return_value.open.return_value = (
            self.mock_response(b"<html>Error</html>", "text/html")
        )

        with self.assertRaises(OpenRouterError):
            request_openrouter(
                self.config,
                self.conversation,
            )

    @patch("app.openrouter.build_opener")
    def test_malformed_json_rejected(self, build_opener):
        build_opener.return_value.open.return_value = (
            self.mock_response(b"invalid json")
        )

        with self.assertRaises(OpenRouterError):
            request_openrouter(
                self.config,
                self.conversation,
            )


if __name__ == "__main__":
    unittest.main()
