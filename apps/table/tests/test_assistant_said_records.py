"""A write of Tables that takes a table, a check, a zone or a customer by the words a person said shows on its card the
one it found, never only those words: «close table 4 of the terrace» says «Table: 4 (Terrace)». The card reads each
of them as the write will find it, and the write checks them with that same read before any card: words several fit,
or none, draw no card and the model asks which one; and the yes holds only for what the card showed (hub#3364,
TABLE-F04, TABLE-F06, TABLE-F10, TABLE-F15, TABLE-F16, BASE-F97)."""

import pytest
from live.operations import get

from apps.table.models import TableSession
from apps.table.tests.conftest import HUB_DB, ctx_for, make_customer, make_session, make_table, make_zone
from base import cards

pytestmark = HUB_DB

HELD = {"source_ref": "hold-1", "held_from": "2026-12-24T21:00:00+01:00", "held_until": "2026-12-24T23:00:00+01:00"}


@pytest.fixture
def room():
    """Table 4 in the Terrace and in the Dining room, both seated; table 7 of the Terrace seated; table 2 of the Dining
    room free; a parked check; and Luis, the only customer of that name."""
    terrace, dining = make_zone("Terrace"), make_zone("Dining room")
    t4, d4, t7 = make_table("4", zone=terrace), make_table("4", zone=dining), make_table("7", zone=terrace)
    make_table("2", zone=dining)
    for table in (t4, d4, t7):
        make_session(table)
    make_customer("Luis Gómez")
    return {"parked": make_session(None, status=TableSession.Status.PARKED)}


def found_cases(parked: TableSession) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    terrace_4 = {"table": "4", "zone": "Terr"}
    found_4 = {"table": "4 (Terrace)", "zone": "Terrace"}
    return [
        ("table.session.close", terrace_4, found_4),
        ("table.session.park", terrace_4, found_4),
        ("table.session.split", terrace_4, found_4),
        ("table.session.set_guests", {**terrace_4, "guests_count": 3}, found_4),
        ("table.session.link_order", {**terrace_4, "order_id": "019b0000-0000-7000-8000-000000000000"}, found_4),
        (
            "table.session.transfer",
            {**terrace_4, "to_table": "2", "to_zone": "Din"},
            {**found_4, "to_table": "2 (Dining room)", "to_zone": "Dining room"},
        ),
        (
            "table.session.merge",
            {**terrace_4, "into_table": "7", "into_zone": "terr"},
            {**found_4, "into_table": "7 (Terrace)", "into_zone": "Terrace"},
        ),
        ("table.table.delete", {"table": "4", "zone": "din"}, {"table": "4 (Dining room)", "zone": "Dining room"}),
        ("table.table.update", {"table": "2", "move_to_zone": "terr"}, {"table": "2 (Dining room)", "move_to_zone": "Terrace"}),
        ("table.zone.delete", {"zone": "terr"}, {"zone": "Terrace"}),
        ("table.zone.update", {"zone": "terr", "name": "Patio"}, {"zone": "Terrace"}),
        ("table.table.create", {"zone": "din", "number": "9"}, {"zone": "Dining room"}),
        ("table.table.bulk_create", {"zone": "din", "count": 2}, {"zone": "Dining room"}),
        (
            "table.session.open",
            {"table": "2", "zone": "din", "customer": "Luis"},
            {"table": "2 (Dining room)", "zone": "Dining room", "customer": "Luis Gómez"},
        ),
        ("table.session.restore", {"id": str(parked.pk), "table": "2"}, {"table": "2 (Dining room)"}),
        ("table.hold.place", {"table": "2", "zone": "din", **HELD}, {"table": "2 (Dining room)", "zone": "Dining room"}),
    ]


#: What a person says of each write's records that several of them fit (the table 4, the zones with an «r»; two Anas),
#: and the refusal the model hears instead of a card.
SEVERAL = [
    ("table.session.close", {"table": "4"}, "table.table_ambiguous"),
    ("table.session.park", {"table": "4"}, "table.table_ambiguous"),
    ("table.session.split", {"table": "4"}, "table.table_ambiguous"),
    ("table.session.set_guests", {"table": "4", "guests_count": 3}, "table.table_ambiguous"),
    ("table.session.transfer", {"table": "7", "to_table": "4"}, "table.table_ambiguous"),
    ("table.session.merge", {"table": "7", "into_table": "4"}, "table.table_ambiguous"),
    ("table.table.delete", {"table": "4"}, "table.table_ambiguous"),
    ("table.table.update", {"table": "2", "move_to_zone": "r"}, "table.zone_ambiguous"),
    ("table.zone.delete", {"zone": "r"}, "table.zone_ambiguous"),
    ("table.zone.update", {"zone": "r", "name": "Patio"}, "table.zone_ambiguous"),
    ("table.table.create", {"zone": "r", "number": "9"}, "table.zone_ambiguous"),
    ("table.table.bulk_create", {"zone": "r", "count": 2}, "table.zone_ambiguous"),
    ("table.session.open", {"table": "4"}, "table.table_ambiguous"),
    ("table.session.open", {"table": "2", "customer": "Ana"}, "customer.customer_ambiguous"),
    ("table.hold.place", {"table": "4", **HELD}, "table.table_ambiguous"),
]

#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("table.session.close", {"table": "9"}, "table.table_not_found"),
    ("table.session.transfer", {"table": "7", "to_table": "9"}, "table.table_not_found"),
    ("table.session.merge", {"table": "7", "into_table": "2", "into_zone": "Bar"}, "table.zone_not_found"),
    ("table.table.delete", {"table": "9"}, "table.table_not_found"),
    ("table.table.update", {"table": "2", "move_to_zone": "Bar"}, "table.zone_not_found"),
    ("table.zone.delete", {"zone": "Bar"}, "table.zone_not_found"),
    ("table.table.create", {"zone": "Bar"}, "table.zone_not_found"),
    ("table.session.open", {"table": "2", "customer": "Marta"}, "customer.customer_unavailable"),
    ("table.hold.place", {"table": "9", **HELD}, "table.table_not_found"),
]


def shown(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(room):
    """«4» of the «Terr» is «4 (Terrace)», as the floor names it; «Luis» is «Luis Gómez»: in Spanish and in English, never
    the words said."""
    for write, arguments, expected in found_cases(room["parked"]):
        for language in ("es", "en"):
            said = shown(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


