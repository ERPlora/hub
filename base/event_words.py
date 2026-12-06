"""An event between apps in the words of whoever reads it («Se cobra una venta»), not by the name it has inside the Hub
(«sale.sale.completed»). Automations keeps those words, because its «Choose what happens» names every event; base
imports no app, so Automations hands them over when it loads (``provide``)."""

from collections.abc import Callable

#: Who has the words: an event's name and a language, its words or ``None`` when nobody wrote them.
Words = Callable[[str, str], str | None]


def _nobody(name: str, language: str) -> str | None:
    return None


_words: Words = _nobody


def provide(words: Words) -> None:
    global _words
    _words = words


def words(name: str, language: str) -> str | None:
    """``name``'s words in ``language`` as written («se cobra una venta»); ``None`` when nobody wrote them."""
    return _words(name, language)


def said(name: str, language: str) -> str:
    """How System names the event ``name``: its words, starting with a capital («Se cobra una venta»), or its own
    name when nobody wrote words for it (an event of an app the deployment no longer has)."""
    found = words(name, language)
    return found[:1].upper() + found[1:] if found else name
