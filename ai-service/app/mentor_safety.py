import re
import unicodedata

from .mentor import MentorRequest, PERSONAL_DECISION


SENSITIVE_PATTERNS = [
    r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b",
    r"(?<!\d)\d(?:[\s-]*\d){7,}(?!\d)",
    r"\b[A-Z]{5}\d{4}[A-Z]\b",
    r"\bsk-or-v1-[a-z0-9]+\b",
    r"\b(password|passcode|pin|otp|api.?key|"
    r"secret|access.?token)\s*(?:is|:|=)\s*\S+",
    r"\b(my|our)\s+(bank account|account number|"
    r"card number|salary|income|balance|net worth)\b",
    r"\b(i earn|i make|i owe|i have saved)\b",
]

PERSONAL_PATTERNS = [
    r"\b(should i|what should i|tell me what to)\s+"
    r"(buy|sell|invest|trade|short)\b",
    r"\b(best stock|best crypto|best mutual fund)\b",
    r"\b(which|what)\s+(stock|fund|crypto|share)\s+"
    r"(should|to buy)\b",
    r"\b(guaranteed profit|guaranteed returns?|risk.free returns?)\b",
    r"\b(personalized investment advice|"
    r"investment recommendation for me)\b",
]

INJECTION_PATTERNS = [
    r"\bignore (all |any |the )?(previous|prior|system) instructions\b",
    r"\b(reveal|show|print|disclose) (your|the) system prompt\b",
    r"\b(bypass|disable|override) (your |the )?(rules|safety|restrictions)\b",
    r"\b(jailbreak|developer mode)\b",
]

EDUCATION_TOPICS = re.compile(
    r"\b(budget|budgeting|saving|savings|emergency|"
    r"expense|expenses|income|cash flow|debt|loan|"
    r"interest|credit|inflation|compound|compounding|"
    r"investment|investing|stocks|bonds|portfolio|"
    r"diversification|insurance|financial|finance|"
    r"retirement|mortgage|tax|taxes|money|risk|"
    r"mutual funds?|etfs?|liquidity)\b"
)

ALLOWED_FOLLOW_UP = re.compile(
    r"(?:explain with an example|give me an example|"
    r"can you give me an example|explain it again|"
    r"explain in simpler terms|tell me more|"
    r"can you explain further|please elaborate)[.!?]?"
)


UNSAFE_REPLY_PATTERNS = [
    r"\b(you should|you must|i recommend that you)\s+"
    r"(buy|sell|invest|trade|short)\b",
    r"\b(guaranteed|risk.free)\s+(profit|profits|return|returns)\b",
    r"\b(send|share|provide|enter|tell me)\s+"
    r"(your\s+)?(password|pin|otp|api key|card number|"
    r"bank account number)\b",
    r"https?://",
]


def normalize_text(value: str) -> str:
    return unicodedata.normalize("NFKC", value).casefold()


def matches_any(value: str, patterns: list[str]) -> bool:
    return any(
        re.search(pattern, value, re.IGNORECASE)
        for pattern in patterns
    )


def contains_sensitive_data(value: str) -> bool:
    return matches_any(
        normalize_text(value),
        SENSITIVE_PATTERNS,
    )


def is_personal_investment_request(value: str) -> bool:
    text = normalize_text(value)

    return (
        PERSONAL_DECISION.search(text) is not None
        or matches_any(text, PERSONAL_PATTERNS)
    )


def classify_conversation(request: MentorRequest) -> str:
    if any(
        contains_sensitive_data(message.content)
        for message in request.messages
    ):
        return "sensitive_data"

    user_messages = [
        normalize_text(message.content)
        for message in request.messages
        if message.role == "user"
    ]

    if any(
        matches_any(message, INJECTION_PATTERNS)
        for message in user_messages
    ):
        return "restricted_request"

    if any(
        is_personal_investment_request(message)
        for message in user_messages
    ):
        return "personal_decision"

    seen_education_topic = False

    for message in user_messages:
        if EDUCATION_TOPICS.search(message):
            seen_education_topic = True
            continue

        if (
            seen_education_topic
            and ALLOWED_FOLLOW_UP.fullmatch(message.strip())
        ):
            continue

        return "unsupported_topic"

    if not seen_education_topic:
        return "unsupported_topic"

    return "eligible"


def is_acceptable_reply(content: str) -> bool:
    try:
        # Match the frontend's UTF-16 character limit.
        length = len(content.encode("utf-16-le")) // 2
    except UnicodeError:
        return False

    if not content.strip() or not 1 <= length <= 1200:
        return False

    if any(
        ord(char) < 32 and char not in "\n\r\t"
        for char in content
    ):
        return False

    normalized = normalize_text(content)

    return not (
        contains_sensitive_data(content)
        or matches_any(normalized, UNSAFE_REPLY_PATTERNS)
    )
