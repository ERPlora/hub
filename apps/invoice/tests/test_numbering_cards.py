"""hub#3340: the assistant's card of a numbering says its format as the first number it gives («ZEV-2026-0001»), as the
list of «Number format» and the Series table do, never by the placeholders it is kept with
(«{prefix}-{year}-{seq:04d}»). INVOICE-F12, F13 and F32.
"""

import dataclasses
import json
from typing import Literal, get_origin

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import get, registry

from apps.invoice.models import InvoiceSeries
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from base import assistant

pytestmark = HUB_DB

CREATE, UPDATE, QUOTES = "invoice.series.create", "invoice.series.update", "invoice.quote_numbering.update"
SHORT = "{prefix}-{year}-{seq:04d}"
EVENTS = {"code": "eventos", "name": "Eventos", "invoice_type": "F1", "year": 2027}


def said(name: str, arguments: dict, ctx=None) -> dict:
    """What the card of ``name`` says of the prefix and of the format, by the datum."""
    ctx = ctx or dataclasses.replace(ctx_for(), language="es")
    card = assistant.cards.card(get(name), arguments, ctx.language, ctx)
    return {field["name"]: field["value"] for field in card["fields"] if field["name"] in ("prefix", "format")}


def series(**data) -> str:
    made = run(CREATE, {"code": "TIENDA", "invoice_type": "F1", "year": 2026, "prefix": "TDA", **data})
    return str(made.id)


def test_a_new_series_says_the_first_number_it_will_give():
    assert said(CREATE, {**EVENTS, "prefix": "ZEV", "format": SHORT}) == {"prefix": "ZEV", "format": "ZEV-2027-0001"}


def test_the_first_number_is_one_wherever_the_series_starts():
    """As the list of formats and the Series table say it: the number it starts at is another line of the card."""
    card = said(CREATE, {**EVENTS, "prefix": "ZEV", "format": SHORT, "next_number": 120})
    assert card["format"] == "ZEV-2027-0001"


def test_without_a_prefix_a_new_series_says_its_code():
    assert said(CREATE, {**EVENTS, "format": SHORT}) == {"format": "EVENTOS-2027-0001"}
    assert said(CREATE, {**EVENTS, "prefix": "", "format": ""}) == {"prefix": "EVENTOS", "format": "EVENTOS-2027-000001"}
    # Painted as a text, not as a datum left empty.
    card = assistant.cards.card(get(CREATE), {**EVENTS, "prefix": "", "format": ""}, "es", ctx_for())
    assert {field["kind"] for field in card["fields"] if field["name"] in ("prefix", "format")} == {"text"}


def test_a_format_written_by_hand_is_said_by_its_number_too():
    by_hand = {**EVENTS, "prefix": "ZEV", "format": "{code}/{year}/{prefix}{seq}"}
    assert said(CREATE, by_hand)["format"] == "EVENTOS/2027/ZEV1"


def test_a_changed_format_says_the_number_with_what_the_series_keeps():
    series_id = series()
    assert said(UPDATE, {"series_id": series_id, "format": SHORT}) == {"format": "TDA-2026-0001"}
    assert said(UPDATE, {"series_id": series_id, "prefix": "OF", "format": ""}) == {
        "prefix": "OF",
        "format": "OF-2026-000001",
    }


def test_an_emptied_prefix_is_said_as_the_code_it_becomes():
    series_id = series(format=SHORT)
    assert said(UPDATE, {"series_id": series_id, "prefix": ""}) == {"prefix": "TIENDA"}
    assert said(UPDATE, {"series_id": series_id, "prefix": "", "format": SHORT})["format"] == "TIENDA-2026-0001"


def test_the_quotes_numbering_says_the_number_with_the_prefix_they_have_or_the_new_one(today):
    assert said(QUOTES, {"format": SHORT}) == {"format": f"PRE-{today.year}-0001"}
    assert said(QUOTES, {"prefix": "OF", "format": SHORT}) == {"prefix": "OF", "format": f"OF-{today.year}-0001"}
    run(QUOTES, {"prefix": "OFE"})
    assert said(QUOTES, {"format": ""}) == {"format": f"OFE-{today.year}-000001"}
    assert said(QUOTES, {"prefix": "OF"}) == {"prefix": "OF"}


def test_drawing_the_card_takes_no_number_and_changes_nothing():
    series_id = series()
    before = InvoiceSeries.objects.filter(pk=series_id).values().get()
    said(UPDATE, {"series_id": series_id, "prefix": "", "format": SHORT})
    said(CREATE, {**EVENTS, "format": SHORT})
    assert InvoiceSeries.objects.filter(pk=series_id).values().get() == before
    assert not InvoiceSeries.objects.filter(code="EVENTOS").exists()


@pytest.mark.parametrize(
    ("name", "arguments"),
    [
        (CREATE, {**EVENTS, "year": "soon", "format": SHORT}),
        (UPDATE, {"series_id": "01999999-0000-7000-8000-000000000000", "format": SHORT}),
        (QUOTES, {"prefix": "", "format": SHORT}),
    ],
)
def test_a_write_that_will_be_refused_makes_no_number_up(name, arguments):
    """A year that is none, a series that is not there, quotes without a prefix: the card stays as it came."""
    assert said(name, arguments)["format"] == SHORT


def test_a_series_asked_with_the_numbers_another_series_gives_is_refused_saying_which():
    """hub#3432: confirmed, the write refuses it and the model hears which series numbers like that, in the person's
    language, under the field to change."""
    series()
    ctx = dataclasses.replace(ctx_for(), language="es")
    with translation.override("es"):
        failure, made = shared.run(ctx, get(CREATE), {**EVENTS, "year": 2026, "prefix": "TDA"})
    said_es = "La serie TIENDA ya numera así (TDA-2026-000001): elige otro prefijo u otro formato."
    assert made is None
    assert json.loads(failure.content) == {
        "error": {"code": "invoice.series_numbers_taken", "message": said_es, "fields": {"prefix": said_es}}
    }
    assert not InvoiceSeries.objects.filter(code="EVENTOS").exists()


def test_every_write_of_the_assistant_that_takes_a_number_format_says_its_number():
    """The class of the fault: a write that starts to take one (a ``format`` that is free text, not a closed list) has
    its number on its card before it ships."""
    takes_one = {
        op.name
        for op in registry.values()
        if op.kind == "command"
        and op.ai
        and (info := op.input.model_fields.get("format")) is not None
        and get_origin(info.annotation) is not Literal
    }
    assert takes_one == {CREATE, UPDATE, QUOTES}
