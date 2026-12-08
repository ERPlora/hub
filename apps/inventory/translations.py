"""The text of a product or a category in the other language of the public pages.

The public pages speak English and Spanish. A business writes its catalog in its own language and gives the other
one as a translation, stored under that language's code. The translation is optional, and a text left empty is
not kept.
"""

from django.conf import settings

from base.tenancy.context import current_hub

NAME = "name"
DESCRIPTION = "description"


def business_language() -> str:
    """The language the business writes in, as the hub records it."""
    hub = current_hub()
    return hub.language if hub else ""


def other_language(business: str) -> str:
    """The language a translation is written in: the one of the Hub's languages the business does not write in."""
    own = business or settings.LANGUAGE_CODE
    return next((code for code, _label in settings.LANGUAGES if code != own), own)


def with_changes(translations: dict, language: str, **texts: str | None) -> dict:
    """``translations`` with the texts of ``language`` changed: ``None`` keeps one, an empty text removes it."""
    entry = dict(translations.get(language, {}))
    for key, text in texts.items():
        if text is None:
            continue
        if text:
            entry[key] = text
        else:
            entry.pop(key, None)
    kept = {code: stored for code, stored in translations.items() if code != language}
    return {**kept, language: entry} if entry else kept


def text_in(translations: dict, language: str, key: str) -> str | None:
    """The translated text of ``key`` in ``language``, or ``None`` when there is none."""
    return translations.get(language, {}).get(key) or None
