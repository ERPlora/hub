"""Regenerating the QR of a table said by its number and its zone shows on the assistant's card the table it found, never
only those words: «regenerate the QR of table 4 on the terr» says «4 (Terrace)». The card reads the table and its zone
as regenerating will find them, and regenerating checks them with that same read before any card: words several tables
fit, or none, draw no card and the model asks which one; and the yes holds only for the table the card showed
(hub#3364, ONLINE_ORDER-F01, BASE-F97)."""

from dataclasses import replace

import pytest
from live.operations import get

from apps.online_order.models import TableCode
from base import assistant
from base.tests.test_assistant_yes_for_its_card import (
    no_card_but_the_model_hears,
    said,
    turn_as,
    yes_to_its_card,
)
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, ctx_for, make_table, make_zone

pytestmark = HUB_DB

REGENERATE = "online_order.qr_code.regenerate"


def person(role: str = "hub_admin", *, permissions: set[str] | None = None, language: str = "es"):
    return replace(ctx_for(role, permissions=permissions), language=language)


def shown(arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(REGENERATE), arguments, language, person(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def regenerated() -> set:
    return set(TableCode.objects.values_list("table_id", flat=True))


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_table_said_is_shown_as_regenerating_finds_it(two_tables_4, language):
    said_terrace_4 = shown({"table": "4", "zone": "Terr"}, language)
    assert {name: said_terrace_4.get(name) for name in ("table", "zone")} == {"table": "4 (Terrace)", "zone": "Terrace"}
    assert shown({"table": "7"}, language).get("table") == "7 (Terrace)"


@pytest.mark.parametrize(
    ("arguments", "code"),
    [
        ({"table": "4"}, "table.table_ambiguous"),
        ({"table": "9"}, "table.table_not_found"),
        ({"table": "4", "zone": "Bar"}, "table.zone_not_found"),
        ({"id": "019b0000-0000-7000-8000-000000000000"}, "table.table_not_found"),
    ],
    ids=["several", "no-table", "no-zone", "no-id"],
)
def test_words_several_tables_fit_or_none_draw_no_card_and_the_model_hears_it(two_tables_4, arguments, code):
    plan = turn_as(person(), call(REGENERATE, arguments))
    no_card_but_the_model_hears(plan, code)
    assert regenerated() == set()


def test_whoever_may_regenerate_the_codes_without_seeing_them_gets_the_card_naming_the_table(two_tables_4):
    """A role of the business's own that regenerates the codes and sees the tables, with no right to see the codes."""
    only_regenerating = {"base.view_home", "online_order.change_qr_code", "table.view_table"}
    plan = turn_as(person(permissions=only_regenerating), call(REGENERATE, {"table": "4", "zone": "din"}))
    assert plan["confirm"]["operation"] == REGENERATE
    assert dict(said(plan))["table"] == "4 (Dining room)"


def test_holding_every_right_of_online_orders_but_seeing_the_codes_still_draws_the_card(two_tables_4):
    every_other = {held for held in ctx_for().permissions if held != "online_order.view_qr_code"}
    plan = turn_as(person(permissions=every_other), call(REGENERATE, {"table": "7"}))
    assert dict(said(plan))["table"] == "7 (Terrace)"


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
def test_whoever_may_not_regenerate_the_codes_hears_it_is_not_available_and_no_table_is_named(two_tables_4, role):
    plan = turn_as(person(role), call(REGENERATE, {"table": "7"}))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]
    assert "7 (Terrace)" not in str(plan)


def test_the_yes_regenerates_the_table_its_card_showed(two_tables_4):
    """Positive control: nothing changed between the card and the yes."""
    done = yes_to_its_card(person(), REGENERATE, {"table": "4", "zone": "Terr"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert regenerated() == {two_tables_4["t4"].pk}


def test_the_yes_regenerates_the_table_of_the_id_given_alone(two_tables_4):
    done = yes_to_its_card(person(), REGENERATE, {"id": str(two_tables_4["t7"].pk)})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert regenerated() == {two_tables_4["t7"].pk}


def test_the_yes_regenerates_nothing_when_another_table_fits_the_words_better_before_it(two_tables_4):
    """«4» of the «Terr» showed «4 (Terrace)»; before the yes somebody makes a zone called «Terr» with its own table 4
    (the same name wins over one that holds it): the yes regenerates neither, and the card it shows now names the new
    one."""
    made = []
    done = yes_to_its_card(
        person(), REGENERATE, {"table": "4", "zone": "Terr"},
        meanwhile=lambda: made.append(make_table("4", make_zone("Terr"))),
    )
    assert done["executed"] == []
    assert dict(said(done))["table"] == "4 (Terr)"
    assert regenerated() == set()


def test_beside_its_id_the_yes_holds_whatever_the_words_fit_meanwhile(two_tables_4):
    """With the table's id the words beside it are neither read nor checked: another table that comes to fit them before
    the yes changes nothing, and the yes regenerates the table of the id."""
    done = yes_to_its_card(
        person(), REGENERATE, {"id": str(two_tables_4["d4"].pk), "table": "4", "zone": "Terr"},
        meanwhile=lambda: make_table("4", make_zone("Terr")),
    )
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert regenerated() == {two_tables_4["d4"].pk}


def test_the_table_and_its_zone_are_read_by_the_check_and_left_unread_beside_the_table_s_id():
    fields = get(REGENERATE).input.model_fields
    marks = {name: fields[name].json_schema_extra["refers"] for name in ("table", "zone")}
    assert {name: (mark["read"], mark["by"], set(mark.get("unless", ()))) for name, mark in marks.items()} == {
        "table": ("online_order.qr_code.table", "table", {"id"}),
        "zone": ("online_order.qr_code.table", "zone", {"id"}),
    }
    assert assistant.cards.check_of(get(REGENERATE)) == "online_order.qr_code.table"
