"""What the assistant is told of the data an event brings (FLOW-F17): of an event it reads by its name, the data the
last one brought in this business, each by its name on the screens, never their values. Asked for a task when the till
closes with a difference, it guessed ``input.difference`` and told the owner it could not check it."""

import datetime as dt
import json

from django.utils import timezone
from live.assistant import running
from live.assistant.tools import description
from live.models import OutboxEvent
from live.operations import get

from apps.flow.phrasing import screen_words
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, run

pytestmark = HUB_DB

CLOSED = "cash_register.session.closed"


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
            f"input.{name}": fields[name]
            for name in ("session_id", "number", "expected_balance", "closing_balance", "difference", "auto_closed")
        }


def test_an_event_that_has_not_happened_here_says_so_with_no_data(hub_b):
    with use_hub(hub_b):
        happened(CLOSED, {"difference": 5}, scope=B)
    [event] = told({"names": [CLOSED]})["events"]
    assert event["data"] == {}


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


def test_the_tool_says_what_the_data_are_and_what_to_do_without_them():
    said = description(get("flow.catalog.read"))
    assert (
        "An event read by name comes with its `data`: what it brought the last time it happened here, by path, each "
        "with its name on the screens. Use those paths as they are, with no doubt about them. An event may "
        "bring at times a datum its last one did not: never say that it does not exist, that is a guess too. Empty "
        "`data`: it has not happened here yet, or brought nothing. Put each guess in the draft's `notes`."
    ) in said


def test_the_draft_tells_the_model_to_say_a_doubt_with_the_words_of_the_screens():
    assert "never by its path (`input.difference`)" in description(get("flow.draft.propose"))
