"""An event between apps said in the words of whoever reads it («Se cobra una venta»), never by the name it has inside
the Hub («sale.sale.completed»): System's log and failed events, and the assistant's card that resends or discards one,
name it so. The words are the ones Automations shows in «Choose what happens»."""

import pytest
from live.meta import declared_events

from base import event_words


@pytest.mark.parametrize(
    ("language", "said"),
    [("en", "A sale is charged"), ("es", "Se cobra una venta")],
)
def test_an_event_is_said_in_the_persons_words_starting_with_a_capital(language, said):
    assert event_words.said("sale.sale.completed", language) == said


def test_an_event_nobody_wrote_words_for_keeps_its_own_name():
    """An event of an app the deployment no longer has: shown as it is, never a crash nor made-up words."""
    assert event_words.words("oldapp.thing.done", "es") is None
    assert event_words.said("oldapp.thing.done", "es") == "oldapp.thing.done"


def test_every_event_a_business_can_record_has_its_words_in_english_and_in_spanish():
    """Every event an app or the platform declares can reach System's log, so each one has its words; only what the
    control database records (``control.*``) never reaches a business. A new event without them fails here: add them
    to ``flow.events`` of ``apps/flow/frontend/locale/{en,es}.json``, as «Choose what happens» names it."""
    without_words = sorted(
        f"{name} ({language})"
        for name in declared_events()
        if not name.startswith("control.")
        for language in ("en", "es")
        if not (event_words.words(name, language) or "").strip()
    )
    assert without_words == []


def test_saying_an_event_never_respells_the_site():
    """The capital goes on a phrase's first word, so no phrase starts with «erplora.com»: it would read «Erplora.com»."""
    respelled = sorted(
        f"{name} ({language})"
        for name in declared_events()
        for language in ("en", "es")
        if "Erplora" in event_words.said(name, language)
    )
    assert respelled == []
