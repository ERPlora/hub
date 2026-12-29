"""What the assistant reads of a table once its check is voided through Sales (SALE-F18, TABLE-F20): the void's answer says
which table it was at and how that table is now, as the floor plan paints it. It had read the table occupied before
voiding, and with nothing newer to go by it told that a table already free was still open."""

import json

import pytest
from django.apps import apps
from django.utils import translation
from live.context import OperationContext
from live.errors import Conflict

from apps.sale.models.orders import Order
from apps.table.queries import floor
from base import activation
from base.tests import card_turn

from .conftest import HUB_DB, add_line, ctx_for, make_hold, make_table, make_zone, run
from .test_assistant_void_check import SAID, YES

pytestmark = HUB_DB

VOID = "sale.order.void"
VOID_ORDERED = "sale.order.void_ordered"


@pytest.fixture(params=[VOID, VOID_ORDERED])
def void(request) -> str:
    return request.param


@pytest.fixture
def coffee(product):
    return product("Coffee", "COF", 150, "restaurant.drink")


@pytest.fixture
def table():
    return make_table("3", zone=make_zone("Comedor"))


def seat(table, **more):
    return run("table.session.open", {"table_id": str(table.id), **more}, ctx_for("hub_employee"))


def heard(void: str, order_id, asking: OperationContext | None = None) -> dict:
    """What the model reads once the person confirmed the card of ``void`` for the check ``order_id``."""
    asking = asking or ctx_for("hub_manager", language="es")
    card = card_turn.turn(asking, card_turn.call(void, {"order_id": str(order_id)}), said=SAID)
    done = card_turn.turn(asking, card["pending"][0], said=SAID, decision=YES)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    return json.loads(done["append"][0]["content"])


def painted(table) -> str:
    return run("table.table.get", {"id": str(table.id)}).shown_status


def said(shown: str) -> str:
    """A state a table's row shows, as the person reads it in Spanish: the model reads that name, never the code."""
    with translation.override("es"):
        return str(dict(apps.get_app_config("table").choices["shown_status"])[shown])


def test_the_table_of_the_voided_check_is_told_free_in_the_persons_language(void, table):
    answer = heard(void, seat(table).order_id)
    assert answer["status"] == "Anulada"
    assert answer["table"] == {"label": "3 (Comedor)", "status_now": "Disponible", "open_checks": 0}
    assert "table.status_now" not in answer.get("screen_names", {})
    assert painted(table) == "available"


def test_a_table_with_another_check_open_is_told_occupied(void, table, coffee):
    session = seat(table, guests_count=2)
    line = add_line(session.order_id, coffee).lines[0]
    add_line(session.order_id, coffee)
    split = run("table.session.split", {"id": str(session.id), "line_ids": [str(line.id)]}, ctx_for("hub_employee"))

    answer = heard(void, split.new_session.order_id)

    assert answer["table"] == {"label": "3 (Comedor)", "status_now": "Ocupada", "open_checks": 1}
    assert painted(table) == "occupied"


def test_a_table_with_an_order_from_its_qr_waiting_is_told_occupied_with_no_check(void, table, monkeypatch):
    session = seat(table)
    monkeypatch.setattr(floor, "waiting_tables", lambda scope: frozenset({table.id}))
    assert heard(void, session.order_id)["table"] == {"label": "3 (Comedor)", "status_now": "Ocupada", "open_checks": 0}


def test_a_table_reserved_soon_is_told_reserved(void, table):
    session = seat(table)
    make_hold(table, starts_in=30)
    assert (heard(void, session.order_id)["table"]["status_now"], painted(table)) == (said("reserved"), "reserved")


def test_a_table_out_of_service_is_told_so(void, table):
    session = seat(table)
    type(table).objects.filter(pk=table.pk).update(blocked=True)
    assert (heard(void, session.order_id)["table"]["status_now"], painted(table)) == (said("blocked"), "blocked")


def test_a_table_no_longer_in_use_is_told_inactive(void, table):
    session = seat(table)
    type(table).objects.filter(pk=table.pk).update(is_active=False)
    assert (heard(void, session.order_id)["table"]["status_now"], painted(table)) == (said("inactive"), "inactive")


def test_a_check_of_no_table_names_none(void):
    order = run("sale.order.open", {"label": "Ana"})
    assert heard(void, order.id)["table"] is None


def test_a_check_taken_off_its_table_names_none(void, table):
    session = seat(table)
    run("table.session.park", {"id": str(session.id)}, ctx_for("hub_employee"))
    assert heard(void, session.order_id)["table"] is None


def test_a_check_moved_to_another_table_names_the_one_it_was_at_last(void, table):
    session = seat(table)
    other = make_table("8", zone=table.zone)
    run("table.session.transfer", {"id": str(session.id), "to_table_id": str(other.id)}, ctx_for("hub_employee"))
    assert heard(void, session.order_id)["table"]["label"] == "8 (Comedor)"


def test_with_tables_off_no_table_is_named(void, table, monkeypatch):
    session = seat(table)
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"table"}))
    assert heard(void, session.order_id)["table"] is None


@pytest.mark.parametrize("missing", ["table.view_session", "table.view_table"])
def test_whoever_may_not_see_the_tables_hears_of_none_and_still_voids(void, table, missing):
    session = seat(table)
    asking = ctx_for(permissions=set(ctx_for().permissions) - {missing}, language="es")
    assert heard(void, session.order_id, asking)["table"] is None


@pytest.mark.parametrize("failure", [Conflict("The floor cannot be read.", code="table.unreadable"), RuntimeError("boom")])
def test_a_floor_that_cannot_be_read_names_no_table_and_the_check_stays_voided(void, table, monkeypatch, caplog, failure):
    session = seat(table)

    def unreadable(scope):
        raise failure

    monkeypatch.setattr(floor, "waiting_tables", unreadable)
    answer = heard(void, session.order_id)
    assert (answer["status"], answer["table"]) == ("Anulada", None)
    assert Order.objects.get(pk=session.order_id).status == Order.Status.VOIDED
    assert "table.table.get" in caplog.text
