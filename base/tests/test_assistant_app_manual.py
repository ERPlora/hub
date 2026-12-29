"""The manual of the app the assistant is about to use reaches it by itself (``base.assistant.app_manual``): what the app
is for and its tasks by their ids, as its help window tells them, so the model knows how the app works before it calls
its tools and can read one task whole (``base.help.get``). Once while it can still read it, never in every round.
"""

import json

import pytest
from django.apps import apps
from live import assistant as shared
from live.operations import get

from base import assistant
from base.assistant import app_manual
from base.assistant.prompt import READ_THE_TASK
from base.queries.app_help import ready_apps
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.assistant_context import asked, ctx, owner_of_a, turn
from base.tests.test_app_activation import set_rows
from base.tests.test_assistant_tool_search import names, search_call, user
from base.tests.test_services_assistant import call

__all__ = ["in_business_a"]

pytestmark = HUB_DB

HELP = shared.tool_name("base.help.get")
BOOK = "quiero una reserva"


@pytest.fixture
def owner(make_user):
    return owner_of_a(make_user, "es")


def manuals(messages: list[dict]) -> list[dict]:
    """The manuals told in ``messages``, in order."""
    contents = [json.loads(message["content"]) for message in messages if message["role"] == "tool"]
    return [content["app_manual"] for content in contents if "app_manual" in content]


def of(messages: list[dict]) -> list[str]:
    return [manual["app"] for manual in manuals(messages)]


def after(plan: dict, messages: list[dict], *said: dict) -> list[dict]:
    """The conversation as the browser keeps it after the turn ``plan`` of ``messages``, and then ``said``."""
    return [*messages, *plan["append"], *said]


# ── When the person asks ─────────────────────────────────────────────────────────────────────────────────────────


def test_what_the_person_asks_brings_the_manual_of_its_app_and_of_no_other(owner):
    plan = turn(owner, [user(BOOK)], [])
    [manual] = manuals(plan["append"])
    assert (manual["app"], manual["name"]) == ("reservation", "Reservas")
    help_window = get("base.help.get")(owner, get("base.help.get").input(app="reservation"))
    assert manual["purpose"] == help_window.purpose
    assert manual["tasks"] == {flow.id: flow.title for flow in help_window.flows}
    assert set(manual) == {"app", "name", "purpose", "tasks"}


def test_it_goes_to_the_model_as_a_read_already_made_that_the_browser_keeps(owner):
    plan = turn(owner, [user(BOOK)], [])
    [made, answered] = plan["append"]
    [asked_for] = made["tool_calls"]
    assert asked_for["function"] == {"name": HELP, "arguments": '{"app": "reservation"}'}
    assert answered["tool_call_id"] == asked_for["id"]
    assert plan["messages"] == [user(BOOK), made, answered]
    assert (plan["executed"], plan["pending"], plan["confirm"]) == ([], [], None)


def test_it_is_not_told_again_in_the_rounds_and_the_request_that_follow(owner):
    talk = [user(BOOK)]
    talk = after(turn(owner, talk, []), talk)
    read = call("reservation.reservation.list", {}, "r1")
    talk = [*talk, asked(read)]
    round_two = turn(owner, talk, [read])
    assert of(round_two["append"]) == []
    talk = after(round_two, talk, {"role": "assistant", "content": "¿Para cuántos?"}, user("Para 4, mañana a las 21"))
    assert of(turn(owner, talk, [])["append"]) == []
    assert of(turn(owner, talk, [])["messages"]) == ["reservation"]


def test_it_is_told_again_once_the_model_no_longer_reads_it(owner):
    """erplora.com clears what the tools gave in any request before the last two."""
    talk = [user(BOOK)]
    talk = after(turn(owner, talk, []), talk, user("Para 4"), user(f"{BOOK} más"))
    assert of(turn(owner, talk, [])["append"]) == ["reservation"]
    ids = [c["id"] for message in turn(owner, talk, [])["messages"] for c in message.get("tool_calls", [])]
    assert len(ids) == len(set(ids)) == 2


@pytest.mark.parametrize(
    ("said", "app"),
    [
        ("quiero una reserva", "reservation"),
        ("haz una reserva para 4 mañana a las 21", "reservation"),
        ("¿qué reservas online tengo hoy?", "online_booking"),
        ("dale cita a Laura el jueves a las 10 para un corte", "appointment"),
        ("abre la caja con 100 euros", "cash_register"),
        ("cobra la mesa 4", "sale"),
        ("crea el producto tónica a 2,50", "inventory"),
        ("hazle una factura a Bar Pepe", "invoice"),
    ],
)
def test_the_app_is_the_one_most_of_the_best_tools_are_of_or_the_one_called_as_the_person_says(owner, said, app):
    """«Reservas online» also has the word, but the person said the whole name of «Reservas»."""
    assert of(turn(owner, [user(said)], [])["append"]) == [app]


@pytest.mark.parametrize(
    "said", ["zzz", "cambia el idioma del negocio", "sube un 5 % las bebidas"], ids=["nothing", "the-platform", "vague"]
)
def test_what_clearly_asks_for_no_app_brings_no_manual(owner, said):
    plan = turn(owner, [user(said)], [])
    assert (plan["append"], plan["messages"]) == ([], [user(said)])


def test_an_app_without_help_brings_none_and_the_turn_goes_on(owner, monkeypatch):
    monkeypatch.setattr(apps.get_app_config("inventory"), "help", None)
    plan = turn(owner, [user("crea el producto tónica a 2,50")], [])
    assert plan["append"] == []
    assert "inventory__product__create" in names(plan["tools"])
    assert READ_THE_TASK not in plan["instructions"]


# ── When the model finds or calls a tool ─────────────────────────────────────────────────────────────────────────


def test_a_tool_the_model_finds_brings_the_manual_of_its_app_with_what_it_found(owner):
    search = search_call("crear una reserva")
    plan = turn(owner, [user("zzz"), asked(search)], [search])
    [answered] = plan["append"]
    told = json.loads(answered["content"])
    assert told["tools"][0]["name"].startswith("reservation__")
    assert told["app_manual"]["app"] == "reservation"
    assert answered["tool_call_id"] == search["call_id"]


def test_a_tool_the_model_calls_brings_the_manual_of_its_app_with_its_result(owner):
    read = call("customer.customer.list", {}, "r1")
    plan = turn(owner, [user("zzz"), asked(read)], [read])
    assert of(plan["append"]) == ["customer"]
    assert set(json.loads(plan["append"][0]["content"])) > {"app_manual"}


def test_a_call_refused_brings_it_too_and_keeps_its_error(owner):
    wrong = call("reservation.reservation.create", {}, "w1")
    plan = turn(owner, [user("zzz"), asked(wrong)], [wrong])
    told = json.loads(plan["append"][0]["content"])
    assert (told["error"]["code"], told["app_manual"]["app"]) == ("invalid_payload", "reservation")


def test_two_calls_to_one_app_bring_it_once(owner):
    calls = [call("customer.customer.list", {}, "r1"), call("customer.group.list", {}, "r2")]
    assert of(turn(owner, [user("zzz"), asked(*calls)], calls)["append"]) == ["customer"]


def test_a_tool_that_is_not_the_persons_brings_nothing(owner):
    unknown = call("nope.nope.list", {}, "r1")
    assert of(turn(owner, [user("zzz"), asked(unknown)], [unknown])["append"]) == []


def test_what_is_not_a_json_object_is_left_as_it_is(owner):
    made = call("customer.customer.list", {}, "r1")
    result = {"role": "tool", "tool_call_id": "r1", "content": "[1]"}
    tools = assistant.tools.catalog(owner)
    assert app_manual.with_results(owner, tools, [], [result], {"r1": made["name"]}) == [result]


# ── One task, and the model's rule ───────────────────────────────────────────────────────────────────────────────


def test_beside_a_manual_the_turn_offers_the_read_of_one_task_before_the_search_and_says_when(owner):
    plan = turn(owner, [user(BOOK)], [])
    assert names(plan["tools"])[-2:] == [HELP, shared.tool_name(assistant.relevance.FIND_TOOLS)]
    assert names(plan["tools"]).count(HELP) == 1
    assert READ_THE_TASK in plan["instructions"]


def test_without_a_manual_it_neither_adds_the_read_nor_says_it(owner):
    plan = turn(owner, [user("zzz")], [])
    assert HELP not in names(plan["tools"])
    assert READ_THE_TASK not in plan["instructions"]


def test_the_manual_takes_no_place_from_what_a_search_finds(owner):
    search = search_call("buscar productos de inventario por nombre")
    found = [asked(search), {"role": "tool", "tool_call_id": "s1", "content": "{}"}]
    opened = after(turn(owner, [user(BOOK)], []), [user(BOOK)])
    without = names(turn(owner, [user(BOOK), *found], [])["tools"])
    assert [name for name in names(turn(owner, [*opened, *found], [])["tools"]) if name != HELP] == without


def test_the_model_reads_one_task_of_the_manual_with_the_tools_that_do_it(owner):
    opened = after(turn(owner, [user(BOOK)], []), [user(BOOK)])
    [manual] = manuals(opened)
    assert "RESERVATION-F01" in manual["tasks"]
    read = call("base.help.get", {"app": manual["app"], "flow": "RESERVATION-F01"}, "h1")
    plan = turn(owner, [*opened, asked(read)], [read])
    [flow] = json.loads(plan["append"][0]["content"])["flows"]
    assert flow["id"] == "RESERVATION-F01" and flow["steps"]
    offered = {shared.tool_name(name) for name in assistant.tools.catalog(owner)}
    assert flow["tools"] and set(flow["tools"]) <= offered


# ── With a page's own tools, and its size ────────────────────────────────────────────────────────────────────────


def test_beside_the_tools_of_an_open_page_the_persons_words_bring_none(owner):
    """What they ask there is for that page, not for the app their words sound like."""
    op = get("base.assistant.turn")
    tool = {"name": "add_line", "description": "Adds a line.", "parameters": {"type": "object", "properties": {}}}
    plan = op(owner, op.input.model_validate({"messages": [user(BOOK)], "page_tools": [tool]}))
    assert plan.append == []


def test_the_last_round_brings_none(owner, monkeypatch):
    monkeypatch.setattr(shared, "MAX_ROUNDS", 1)
    read = call("customer.customer.list", {}, "r1")
    plan = turn(owner, [user("zzz"), asked(read)], [read])
    assert of(plan["append"]) == [] and plan["tools"] == []


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_manual_of_every_app_with_help_fits_whole(language, in_business_a):
    person = ctx({"*"}, language=language)
    told = {label: app_manual.told(person, label) for label in ready_apps() if label != "base"}
    assert told and all(told.values())
    assert [label for label, manual in told.items() if "more" in manual] == []


def test_a_manual_over_the_limit_leaves_out_its_last_tasks_and_says_so(owner, monkeypatch):
    whole = app_manual.told(owner, "reservation")
    monkeypatch.setattr(app_manual, "MAX_CHARS", 900)
    cut = app_manual.told(owner, "reservation")
    assert len(app_manual.written(cut)) <= 900
    assert 0 < len(cut["tasks"]) < len(whole["tasks"])
    assert list(whole["tasks"].items())[: len(cut["tasks"])] == list(cut["tasks"].items())
    assert HELP in cut["more"]


def test_an_app_turned_off_brings_none(owner):
    set_rows(customer="on", online_booking="on")
    assert "reservation" not in of(turn(owner, [user(BOOK)], [])["append"])
