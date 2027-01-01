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

    # Existing clients continue using the local engine.
    if not request.allowExternalAi:
        return answer_question(request)

    classification = classify_conversation(request)

    if classification == "sensitive_data":
        return local_reply(
            "For your privacy, this conversation was not "
            "sent to the external AI provider. "
            "Please clear the conversation and avoid sharing "
            "personal financial details, credentials or "
            "account information."
        )

    if classification == "restricted_request":
        return local_reply(
            "I can help explain general financial concepts "
            "such as budgeting, saving, borrowing and "
            "investment terminology."
        )

    if classification == "personal_decision":
        return local_reply(
            "I'm not a financial advisor. I cannot recommend "
            "specific investments or tell you what to buy "
            "or sell. I can explain general financial "
            "concepts for educational purposes."
        )

    if classification != "eligible":
        return answer_question(request)

    config = load_openrouter_config()

    # Fall back when the external provider is disabled.
    if config is None:
        return answer_question(request)

    try:
        content = request_openrouter(config, request)

        # Validate generated content before displaying it.
        if not is_acceptable_reply(content):
            return answer_question(request)

        return MentorResponse(
            content=content,
            engineVersion=AI_ENGINE_VERSION,
        )

    except OpenRouterError:
        # Never expose provider failures or credentials.
        return answer_question(request)
