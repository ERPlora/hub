"""What the assistant's model reads of a tool's answer: each value its screens name, by that name in place of its code."""

from live import assistant as shared
from live.assistant.screen_names import screen_names
from live.operations import get

from base.assistant.screen_words import told_by_name


def read_as(operation: str, answer: dict, language: str) -> dict:
    """``answer``, of the tool ``operation``, as the model reads it in ``language``."""
    op = get(operation)
    names = screen_names(op, answer, language)
    return told_by_name(op, {**answer, shared.SCREEN_NAMES: names} if names else answer)
