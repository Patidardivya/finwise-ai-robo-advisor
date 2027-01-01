import logging
from time import monotonic

from pydantic import StrictBool

from .mentor import (
    ENGINE_VERSION,
    MentorRequest,
    MentorResponse,
    answer_question,
)

from .mentor_safety import (
    classify_conversation,
    is_acceptable_reply,
)

from .openrouter import (
    OpenRouterError,
    load_openrouter_config,
    request_openrouter,
)


AI_ENGINE_VERSION = "mentor-openrouter-v1"

logger = logging.getLogger("uvicorn.error")


class HybridMentorRequest(MentorRequest):
    allowExternalAi: StrictBool = False


def local_reply(content: str) -> MentorResponse:
    return MentorResponse(
        content=content,
        engineVersion=ENGINE_VERSION,
    )


def answer_hybrid_question(
    request: HybridMentorRequest,
) -> MentorResponse:
    started = monotonic()

    def finish(
        reply: MentorResponse,
        reason: str,
    ) -> MentorResponse:
        logger.info(
            "mentor_outcome engine=%s reason=%s duration_ms=%d",
            reply.engineVersion,
            reason,
            round((monotonic() - started) * 1000),
        )

        return reply

    if not request.allowExternalAi:
        return finish(
            answer_question(request),
            "local_requested",
        )

    classification = classify_conversation(request)

    if classification == "sensitive_data":
        return finish(
            local_reply(
                "For your privacy, this conversation was not "
                "sent to the external AI provider. "
                "Please clear the conversation and avoid sharing "
                "personal financial details, credentials or "
                "account information."
            ),
            "policy_block",
        )

    if classification == "restricted_request":
        return finish(
            local_reply(
                "I can help explain general financial concepts "
                "such as budgeting, saving, borrowing and "
                "investment terminology."
            ),
            "policy_block",
        )

    if classification == "personal_decision":
        return finish(
            local_reply(
                "I'm not a financial advisor. I cannot recommend "
                "specific investments or tell you what to buy "
                "or sell. I can explain general financial "
                "concepts for educational purposes."
            ),
            "policy_block",
        )

    if classification != "eligible":
        return finish(
            answer_question(request),
            "unsupported_topic",
        )

    config = load_openrouter_config()

    if config is None:
        return finish(
            answer_question(request),
            "provider_not_configured",
        )

    try:
        content = request_openrouter(config, request)

        if not is_acceptable_reply(content):
            return finish(
                answer_question(request),
                "output_rejected",
            )

        return finish(
            MentorResponse(
                content=content,
                engineVersion=AI_ENGINE_VERSION,
            ),
            "provider_success",
        )

    except OpenRouterError:
        return finish(
            answer_question(request),
            "provider_failure",
        )
