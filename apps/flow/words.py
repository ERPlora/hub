"""The words of the Automations screens, by language: the same texts the screens show, for the server's side."""

import functools
import json
from pathlib import Path

from django.conf import settings

from base.text_search import plain_text

#: The words of the app's screens, by language.
LOCALES = Path(__file__).resolve().parent / "frontend" / "locale"


@functools.cache
def screen_words(language: str) -> dict:
    path = LOCALES / f"{language}.json"
    return json.loads((path if path.exists() else LOCALES / "en.json").read_text(encoding="utf-8"))["flow"]


def yes_no_words() -> dict[str, bool]:
    """How a yes and a no are written in a condition, in lower case: as the code writes them and as the screens say them
    in every language of the Hub, also without their accent («si»). A language whose texts lack one adds none."""
    found = {"true": True, "false": False}
    for language, _name in settings.LANGUAGES:
        said = screen_words(language).get("picker", {})
        for word, value in ((said.get("yes"), True), (said.get("no"), False)):
            if word:
                found |= {word.lower(): value, plain_text(word): value}
    return found
