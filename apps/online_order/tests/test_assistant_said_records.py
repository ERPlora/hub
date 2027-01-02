"""Regenerating the QR of a table said by its number and its zone shows on the assistant's card the table it found, never
only those words: «regenerate the QR of table 4 on the terr» says «4 (Terrace)». The card reads the table and its zone
as regenerating will find them, and regenerating checks them with that same read before any card: words several tables
fit, or none, draw no card and the model asks which one; and the yes holds only for the table the card showed
(hub#3364, ONLINE_ORDER-F01, BASE-F97)."""

from dataclasses import replace

import pytest
from live.operations import get

from apps.online_order.models import TableCode
from base import cards

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

REGENERATE = "online_order.qr_code.regenerate"


def person(role: str = "hub_admin", *, permissions: set[str] | None = None, language: str = "es"):
    return replace(ctx_for(role, permissions=permissions), language=language)


def shown(arguments: dict, language: str) -> dict:
    card = cards.card(get(REGENERATE), arguments, language, person(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def regenerated() -> set:
    return set(TableCode.objects.values_list("table_id", flat=True))


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_table_said_is_shown_as_regenerating_finds_it(two_tables_4, language):
    said_terrace_4 = shown({"table": "4", "zone": "Terr"}, language)
    assert {name: said_terrace_4.get(name) for name in ("table", "zone")} == {"table": "4 (Terrace)", "zone": "Terrace"}
    assert shown({"table": "7"}, language).get("table") == "7 (Terrace)"


def test_the_table_and_its_zone_are_read_by_the_check_and_left_unread_beside_the_table_s_id():
    fields = get(REGENERATE).input.model_fields
    marks = {name: fields[name].json_schema_extra["refers"] for name in ("table", "zone")}
    assert {name: (mark["read"], mark["by"], set(mark.get("unless", ()))) for name, mark in marks.items()} == {
        "table": ("online_order.qr_code.table", "table", {"id"}),
        "zone": ("online_order.qr_code.table", "zone", {"id"}),
    }
    assert cards.check_of(get(REGENERATE)) == "online_order.qr_code.table"
