"""The assistant's card of a table set aside by hand (TABLE-F30) says which table, when and for whom, never the
reference the assistant makes up for it: «Apartar en Mesas: Mesa: 12 · Zona: Sala · Referencia:
hold-mesa12-2026-11-27-2100-pedro». The write still gets it as sent: asking again with it changes the same hold."""

import json

import pytest
from live.operations import get

from apps.table.models import Hold
from apps.table.tests.conftest import HUB_DB, ctx_for, make_table, make_zone
from base import assistant
from base.tests.test_services_assistant import call, turn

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
    card = assistant.cards.card(get("table.hold.place"), HOLD, language, ctx_for(language=language))
    assert [field["name"] for field in card["fields"]] == ["table", "zone", "held_from", "held_until", "party_size", "label"]
    assert REFERENCE not in json.dumps(card, ensure_ascii=False)


def test_the_yes_holds_the_table_with_the_reference_as_sent_and_asking_again_changes_the_same_hold():
    make_table("12", zone=make_zone("Sala"))
    permissions = {"base.view_home", "table.view_table", "table.change_session"}
    for party_size in (2, 4):
        drawn = turn(call("table.hold.place", {**HOLD, "party_size": party_size}), permissions=permissions)
        assert REFERENCE not in json.dumps(drawn["confirm"], ensure_ascii=False)
        plan = turn(*drawn["pending"], decision={"call_id": "c1", "accepted": True}, permissions=permissions)
        assert plan["executed"][0]["outcome"] == "ok"
    assert list(Hold.objects.values_list("source_ref", "party_size")) == [(REFERENCE, 4)]
