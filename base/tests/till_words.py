"""The words of selling at a counter, which a text read by every business (a consultancy that only invoices as much as
a restaurant) must not use."""

import re

_TILL_WORDS = {
    "en": re.compile(r"\b(tills?|cash registers?|POS|points? of sale|counters?|first sale)\b", re.IGNORECASE),
    "es": re.compile(r"\b(TPVs?|cajas?|puntos? de venta|mostrador(?:es)?|primera venta)\b", re.IGNORECASE),
}


def till_words(text: str, language: str) -> list[str]:
    """The words of the till that ``text``, in ``language`` (``en`` or ``es``), uses."""
    return _TILL_WORDS[language].findall(str(text))
