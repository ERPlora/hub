"""Reading a fixed value of a file (a customer's stage, a unit of measure) by its code or by the name the app shows.

A CSV of the Hub carries the codes, and an Excel or a file typed by a person the names, in any language of the Hub.
"""

from collections.abc import Iterable
from functools import cache

from django.conf import settings
from django.db.models import TextChoices
from django.utils import translation

from base.text_search import plain_text


def codes_by_name(choices: Iterable[tuple[str, object]]) -> dict[str, str]:
    """Each code of ``choices`` by itself and by its name in every language of the Hub, written plain; a code wins over
    another value's name."""
    choices = list(choices)
    known = {plain_text(code): code for code, _name in choices}
    for language, _label in settings.LANGUAGES:
        with translation.override(language):
            for code, name in choices:
                known.setdefault(plain_text(str(name)), code)
    return known


@cache
def _codes_of(choices: type[TextChoices]) -> dict[str, str]:
    return codes_by_name(choices.choices)


def choice_named(choices: type[TextChoices], text: str) -> str:
    """The code of ``choices`` that ``text`` says, with or without accents and in any case; empty when it says none."""
    return _codes_of(choices).get(plain_text(text), "")
