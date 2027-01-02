"""What the assistant is told of the data an event brings (FLOW-F17): of an event it reads by its name, the data the
last one brought in this business, each by its name on the screens, never their values. Asked for a task when the till
closes with a difference, it guessed ``input.difference`` and told the owner it could not check it."""

import datetime as dt
import json

from django.utils import timezone
from live.assistant import running
from live.models import OutboxEvent
from live.operations import get

from apps.flow.phrasing import screen_words
from base.operation_description import description_of
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, run

pytestmark = HUB_DB

CLOSED = "cash_register.session.closed"
LOW_STOCK = "inventory.stock.threshold_crossed"


def told(data: dict, language: str = "es") -> dict:
    """What the model reads of ``flow.catalog.read`` with ``data``."""
    outcome = running.run_tool(ctx_for(language=language), get("flow.catalog.read"), json.dumps(data))
    assert outcome.outcome == "ok", outcome.content
    return json.loads(outcome.content)


def happened(name: str, payload: dict, scope=A, **fields) -> None:
    OutboxEvent.objects.create(scope_kind=scope.kind, scope_key=scope.key, name=name, payload=payload, **fields)


def test_the_close_of_the_till_reaches_the_model_with_the_data_it_brings_named_as_the_screens_do():
    run("cash_register.session.open", {"opening_balance": 10000})
    run("cash_register.session.close", {"closing_balance": 9000})
    for language in ("es", "en"):
        [event] = told({"names": [CLOSED, "task.task.create"]}, language)["events"]
        fields = screen_words(language)["fields"]
        assert event["data"] == {
            f"input.{name}": {"name": fields[name], "kind": kind}
            for name, kind in {
                "session_id": "id",
                "number": "text",
                "expected_balance": "amount",
                "closing_balance": "amount",
                "difference": "amount",
                "auto_closed": "yes_no",
            }.items()
        }


def test_an_event_that_has_not_happened_here_brings_what_its_app_sends_named_as_the_screens_do(hub_b):
    """A new business has lowered no stock yet, so nothing says what a low-stock notice brings: asked for a task naming
    the product, the model made up ``input.product_name`` and every task read «Pedir». Its data are what Inventory sends,
    each by its name on the screens; what each one is, only when Inventory declares it (a value of a list)."""
    with use_hub(hub_b):
        happened(LOW_STOCK, {"name": "Agua"}, scope=B)
    for language in ("es", "en"):
        [event] = told({"names": [LOW_STOCK]}, language)["events"]
        fields = screen_words(language)["fields"]
        assert event["data"] == {
            f"input.{name}": {"name": fields[name], "kind": kind}
            for name, kind in {
                "product_id": None,
                "sku": None,
                "name": None,
                "previous_quantity": None,
                "current_quantity": None,
                "low_stock_threshold": None,
                "crossing": "choice",
                "movement_type": "choice",
                "reference": None,
            }.items()
        }


def test_an_amount_of_an_event_that_has_not_happened_here_is_said_as_one_and_an_object_by_what_it_holds():
    data = told({"names": [CLOSED, "tip.tip.adjusted"]})["events"]
    closed, adjusted = ({path: datum["kind"] for path, datum in event["data"].items()} for event in data)
    assert closed["input.difference"] == "amount"
    assert closed["input.number"] is None
    assert {"input.before.amount", "input.after.amount"} <= set(adjusted)
    assert not {"input.before", "input.after"} & set(adjusted)


def test_the_data_are_the_ones_of_the_last_time_with_those_inside_an_object_and_never_a_value():
    happened(CLOSED, {"old": 1}, created_at=timezone.now() - dt.timedelta(hours=1))
    happened(CLOSED, {"source": {"type": "sale", "Ana Ruiz": 1}, "items": [{"name": "Berta"}], "note": "Carla", "difference": None})
    answer = told({"names": [CLOSED]})
    assert set(answer["events"][0]["data"]) == {"input.source.type", "input.note", "input.difference"}
    assert not [name for name in ("Ana Ruiz", "Berta", "Carla") if name in json.dumps(answer)]


def test_only_the_events_read_by_their_name_look_for_their_data():
    happened(CLOSED, {"difference": 5})
    for asked in ({"apps": ["cash_register"]}, {"apps": ["cash_register"], "only_names": True}, {}):
        assert {event.data is None for event in run("flow.catalog.read", asked).events} == {True}, asked


def test_the_catalog_says_what_the_data_are_and_what_none_means():
    said = " ".join(description_of(get("flow.catalog.read")).split())
    assert "each datum with its path, its name on the screens and its kind (an amount is in cents)" in said
    assert (
        "One that has not happened here yet brings what its app sends, a datum without its kind unless its app declares "
        "it (an amount, a value of a list)."
    ) in said


def test_a_draft_says_its_doubts_with_the_words_of_the_screens():
    assert "by its name on the screens and never by its path" in " ".join(description_of(get("flow.draft.propose")).split())


def test_each_datum_says_what_it_is_by_what_its_app_declares_and_else_by_what_it_brought():
    """An amount and a value of a list are what the app of the event declares, also when the last one came empty; what it
    declares nothing of, what its value is."""
    sale = {
        "total": None, "document_type": "invoice", "items_count": 3, "weight": "9.750", "paid": True, "note": "Hola", "code": "0042",
        "day": "2026-12-29", "hour": "21:30:00", "at": "2026-12-29T21:30:00+01:00", "customer_id": "0190b5e2-7c4a-7d3e-9f10-2a3b4c5d6e7f",
        "gone": None, "tip": {"total": 100},
    }  # fmt: skip
    happened("sale.sale.completed", sale)
    [event] = told({"names": ["sale.sale.completed"]})["events"]
    kinds = {path.removeprefix("input."): datum["kind"] for path, datum in event["data"].items()}
    assert kinds == {
        "total": "amount", "document_type": "choice", "items_count": "number", "weight": "number", "paid": "yes_no", "note": "text",
        "code": "text", "day": "date", "hour": "time", "at": "date_time", "customer_id": "id", "gone": "empty", "tip.total": "number",
    }  # fmt: skip


def test_the_sample_of_an_event_says_the_same_kinds():
    happened(CLOSED, {"difference": -1000, "auto_closed": False})
    sample = run("flow.event.sample", {"event": CLOSED}, ctx_for(language="es"))
    assert sample.kinds == {"input.difference": "amount", "input.auto_closed": "yes_no"}
    assert sample.amounts == {"input.difference": "-10,00\xa0€"}
    assert run("flow.event.sample", {"event": "sale.sale.completed"}).kinds == {}
