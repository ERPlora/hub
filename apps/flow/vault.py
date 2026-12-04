"""The automations' secrets box (WORKBOOK FLOW-F26).

A secret's value is sealed (``base.sealing``) under ``settings.FLOW_SECRETS_KEY`` and is only opened to make a call
of a «Call another system» step. Nothing gives it back: no route, live query, history, «Try it» or log.
What a call leaves (its answer, its error) goes through ``mask``/``mask_any``, which hide every value it
used; the hiding is by exact match, so a value the other system sends back encoded (base64, URL) is not
hidden.
"""

from collections.abc import Iterable
from typing import Any

from base import sealing

#: What a secret's value becomes wherever it would show.
MASK = "••••"
_KEY_NAME = "FLOW_SECRETS_KEY"

Unavailable = sealing.Unavailable
Unreadable = sealing.Unreadable


def available() -> bool:
    """Whether this server can keep and use secrets."""
    return sealing.available(_KEY_NAME)


def seal(value: str) -> str:
    """``value`` encrypted, as text; ``Unavailable`` without a usable key."""
    return sealing.seal(value, key_name=_KEY_NAME)


def open_value(token: str) -> str:
    """The value ``seal`` kept; ``Unavailable`` without a key, ``Unreadable`` if this key cannot open it."""
    return sealing.open_value(token, key_name=_KEY_NAME)


def mask(text: str, values: Iterable[str]) -> str:
    """``text`` with every one of ``values`` replaced by ``MASK``, the longest first."""
    for value in sorted({value for value in values if value}, key=len, reverse=True):
        text = text.replace(value, MASK)
    return text


def mask_any(data: Any, values: Iterable[str]) -> Any:
    """``data`` (text, a list, a dict, keys included) with every one of ``values`` hidden."""
    values = list(values)
    if isinstance(data, str):
        return mask(data, values)
    if isinstance(data, list):
        return [mask_any(item, values) for item in data]
    if isinstance(data, dict):
        return {mask_any(key, values): mask_any(item, values) for key, item in data.items()}
    return data
