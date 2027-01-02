"""The assistant's card of a table set aside by hand (TABLE-F30) says which table, when and for whom, never the
reference the assistant makes up for it: «Apartar en Mesas: Mesa: 12 · Zona: Sala · Referencia:
hold-mesa12-2026-11-27-2100-pedro». The write still gets it as sent: asking again with it changes the same hold."""

import datetime as dt
import json

import pytest
from live.operations import get

from apps.table.models import Hold
from apps.table.tests.conftest import HUB_DB, ctx_for, make_table, make_zone
from base import cards

pytestmark = HUB_DB

REFERENCE = "hold-mesa12-2026-11-27-2100-pedro"
HOLD = {
    "table": "12",
    "zone": "Sala",
    "source_ref": REFERENCE,
    "held_from": "2026-11-27T21:00:00+01:00",
    "held_until": "2026-11-27T23:00:00+01:00",
    "party_size": 2,
    "label": "Pedro",
}


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_card_says_the_table_when_and_whom_but_not_the_reference(language):
    card = cards.card(get("table.hold.place"), HOLD, language, ctx_for(language=language))
    assert [field["name"] for field in card["fields"]] == ["table", "zone", "held_from", "held_until", "party_size", "label"]
    assert REFERENCE not in json.dumps(card, ensure_ascii=False)


RELEASE = {"source": "manual", "source_ref": REFERENCE}


def hold_for_pedro() -> Hold:
    table = make_table("12", zone=make_zone("Sala"))
    return Hold.objects.create(
        table=table,
        source="manual",
        source_ref=REFERENCE,
        held_from=dt.datetime.fromisoformat(HOLD["held_from"]),
        held_until=dt.datetime.fromisoformat(HOLD["held_until"]),
        party_size=2,
        label="Pedro",
    )


@pytest.mark.parametrize(
    ("language", "named", "said"),
    [
        ("es", "Retención", "12 (Sala) · Pedro · 27 nov 2026, 21:00–23:00"),
        # English writes a period of hours with thin spaces around the dash and a narrow one before «PM» (CLDR).
        ("en", "Hold", "12 (Sala) · Pedro · Nov 27, 2026, 9:00\u2009–\u200911:00\u202fPM"),
    ],
)
def test_the_card_of_releasing_a_hold_says_its_table_whom_and_when_but_not_the_reference(language, named, said):
    """«Liberar en Mesas: Origen: A mano · Referencia: hold-Z2-ZZQA-2026-12-24-0330» did not say which table was let go."""
    hold_for_pedro()
    card = cards.card(get("table.hold.release"), RELEASE, language, ctx_for(language=language))
    assert [(field["name"], field["label"], field["value"]) for field in card["fields"]][0] == ("source_ref", named, said)
    assert REFERENCE not in json.dumps(card, ensure_ascii=False)


