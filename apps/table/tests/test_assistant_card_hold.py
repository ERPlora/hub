"""The assistant's card of a table set aside by hand (TABLE-F30) says which table, when and for whom, never the
reference the assistant makes up for it: «Apartar en Mesas: Mesa: 12 · Zona: Sala · Referencia:
hold-mesa12-2026-11-27-2100-pedro». The write still gets it as sent: asking again with it changes the same hold."""

import datetime as dt
import json

import pytest
from django.utils import timezone
from live.operations import get

from apps.table.models import Hold
from apps.table.tests.conftest import HUB_DB, ctx_for, make_table, make_zone
from base import assistant
from base import cards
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
    card = cards.card(get("table.hold.place"), HOLD, language, ctx_for(language=language))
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


def test_a_hold_no_longer_there_draws_no_card_and_the_model_hears_why():
    """Released already with that reference, or held by a reservation under it: nothing of the person's is on."""
    released = hold_for_pedro()
    Hold.objects.filter(pk=released.pk).update(status="released", label="")
    Hold.objects.create(
        table=released.table,
        source="reservation",
        source_ref=REFERENCE,
        held_from=released.held_from,
        held_until=released.held_until,
        label="Luis",
    )
    permissions = {"base.view_home", "table.view_table", "table.change_session"}
    drawn = turn(call("table.hold.release", RELEASE), permissions=permissions)
    assert (drawn["confirm"], drawn["pending"]) == (None, [])
    told = json.loads(drawn["append"][0]["content"])["error"]
    assert told == {
        "code": "table.hold_not_found",
        "message": "That hold is not there any more: it was released, it expired, or that booking never held a table.",
    }


def test_the_yes_releases_the_hold_the_card_named():
    hold = hold_for_pedro()
    permissions = {"base.view_home", "table.view_table", "table.change_session"}
    drawn = turn(call("table.hold.release", RELEASE), permissions=permissions)
    plan = turn(*drawn["pending"], decision={"call_id": "c1", "accepted": True}, permissions=permissions)
    assert plan["executed"][0]["outcome"] == "ok"
    hold.refresh_from_db()
    assert (hold.status, hold.label) == ("released", "")


def test_a_hold_found_in_another_conversation_is_released_with_its_card():
    """«Suelta la mesa que guardamos para Pedro», in a conversation that never saw the reference: the assistant finds it
    by the name, and the release draws the card that names it."""
    hold = hold_for_pedro()
    tomorrow = timezone.now() + dt.timedelta(days=1)
    Hold.objects.filter(pk=hold.pk).update(held_from=tomorrow, held_until=tomorrow + dt.timedelta(hours=2))
    permissions = {"base.view_home", "table.view_table", "table.change_session"}
    listed = assistant.tools.run(
        ctx_for(permissions=permissions, language="es"), get("table.hold.list"), json.dumps({"label": "Pedro"})
    )
    assert listed.outcome == "ok", listed.content
    assert REFERENCE in listed.content
    drawn = turn(call("table.hold.release", {"source_ref": REFERENCE}), permissions=permissions)
    assert drawn["confirm"] is not None
    plan = turn(*drawn["pending"], decision={"call_id": "c1", "accepted": True}, permissions=permissions)
    assert plan["executed"][0]["outcome"] == "ok"
    hold.refresh_from_db()
    assert hold.status == "released"


@pytest.mark.parametrize("name", ["table.hold.release", "table.hold.list"])
def test_the_tools_say_how_a_hold_of_another_conversation_is_released(name):
    said = {
        "table.hold.release": "Release a table set aside by hand: its name is forgotten. It goes by its reference: "
        "find it with table.hold.list (by its table, its name or its day), never ask the person for it.",
        "table.hold.list": "List the tables set aside by hand and not released yet, today's and later ones, by their "
        "table, whom they are for or their day: which table, when, for whom and the reference table.hold.release takes. "
        "A reservation of Reservations is not one of them.",
    }
    assert get(name).ai["description"] == said[name]
