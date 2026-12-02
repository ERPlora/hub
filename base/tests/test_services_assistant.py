"""The assistant's operations: ``base.assistant.turn`` prepares a turn — it runs the reads the model
asked for, shows a write's card and runs it only with the person's yes, as the person —, and ``base.assistant.usage``,
``base.assistant.report`` and ``base.assistant.transcribe`` go to erplora.com's gateway (``fake_gateway``).
"""

import dataclasses
import json
from datetime import datetime

import pytest
from django.db import connections
from live import assistant as shared
from live.context import OperationContext, Scope
from live.errors import OperationError, Unauthorized
from live.operations import Operation, get, registry
from ninja import Schema

from base import assistant
from base.models import Hub, Membership
from base.roles import ON
from base.sensitive import VIEW_TEAM_CONTACT
from base.services.assistant import LAST_ROUND
from base.tenancy import context
from base.tenancy.tests.business import HUB_DB, HUB_DB_COMMITTED, A, in_business_a
from base.tests.fake_gateway import gateway
from base.tests.roles import a_role, held_by
from base.tests.test_assistant import SECRET_SET
from base.tests.test_assistant_previews import PricedPreviewOut, count_preview, declaring
from base.tests.test_assistant_previews import settle  # a dangerous write with its preview

#: The fixtures these tests take from elsewhere.
__all__ = ["gateway", "in_business_a", "settle"]

pytestmark = HUB_DB
MANAGER = frozenset({"base.view_home", "demo.*"})
EMPLOYEE = frozenset({"base.view_home", "demo.view"})
ASK = {"role": "user", "content": "crea el elemento Mesa 4"}


def ctx(permissions=MANAGER, *, actor="ana", language="es"):
    return OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language=language)


def run(operation_name, permissions=MANAGER, *, actor="ana", **data):
    op = get(operation_name)
    return op(ctx(permissions, actor=actor), op.input.model_validate(data)).model_dump(mode="json")


def call(name, arguments, call_id="c1"):
    return {"call_id": call_id, "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


def asked(*calls):
    """The model's message that asked for ``calls``, as the browser keeps it."""
    return {
        "role": "assistant",
        "content": "",
        "tool_calls": [
            {"id": c["call_id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"]}}
            for c in calls
        ],
    }


def turn(*calls, decision=None, permissions=MANAGER, messages=None, **extra):
    return run(
        "base.assistant.turn",
        permissions,
        messages=messages or [ASK, asked(*calls)],
        pending=list(calls),
        decision=decision,
        **extra,
    )


def answered(*calls, decision, turn_of=turn, **extra):
    """The person's answer to the card drawn for the first of ``calls``: the turn that draws it, then the answer with
    the calls that wait as that turn gave them back, as the panel does (hub#1208: a yes is for the card it answers).
    ``turn_of`` is the turn of the test (an app's, with its own person and words); ``extra`` goes to both."""
    drawn = turn_of(*calls, **extra)
    return turn_of(*drawn["pending"], decision=decision, **extra)


def waiting(plan) -> list[dict]:
    """The calls that wait, as the model asked for them: without what their card showed (``shown``)."""
    return [{key: value for key, value in call.items() if key != "shown"} for call in plan["pending"]]


def items():
    return [row["name"] for row in run("demo.item.list", EMPLOYEE)["rows"]]


def test_the_turn_is_the_persons_and_not_a_tool():
    op = get("base.assistant.turn")
    assert (op.kind, op.permission) == ("command", "base.view_home")
    assert not assistant.tools.is_tool(op)
    with pytest.raises(Unauthorized):
        run("base.assistant.turn", actor=None, messages=[ASK])


def test_a_new_question_offers_the_tools_of_what_it_asks_and_the_instructions():
    plan = run("base.assistant.turn", messages=[ASK])
    names = [tool["name"] for tool in plan["tools"]]
    assert "demo__item__create" in names
    assert "Spanish" in plan["instructions"]
    assert (plan["append"], plan["executed"], plan["confirm"], plan["pending"]) == ([], [], None, [])
    # The business's currency with its decimals: an amount sent in its minor unit, one of a result as it comes.
    assert "17,00\xa0€ → 1700" in plan["instructions"] and '(`"17,00\xa0€"`): say it as it comes' in plan["instructions"]


def test_a_turn_whose_actor_has_no_role_here_names_none():
    """hub#585: the role comes from the person's ``Membership`` in this business; an actor with none (a key, a
    staff session elsewhere) is named nothing, and its turn still goes."""
    plan = run("base.assistant.turn", messages=[ASK])
    assert "You talk to the" not in plan["instructions"]


def test_a_turn_names_the_role_of_the_persons_membership(make_user):
    ana = make_user("ana", host=A.key, role=Membership.Role.ADMIN)
    plan = run("base.assistant.turn", actor=ana, messages=[ASK])
    assert "You talk to the «Administrador» of this business" in plan["instructions"]


def test_the_instructions_take_the_decimals_of_the_business_currency_not_two():
    """A yen business has no cents, so its turn
    tells the model «17 JPY → 17» (``base.business.get``'s ``currency_decimals``), never a fixed «.00 → 1700»;
    the card's money carries the same decimals."""
    Hub.objects.filter(slug=A.key).update(country="JP")
    plan = turn(call("demo.item.create", {"name": "Mesa 4"}))
    assert "17\xa0JPY → 17" in plan["instructions"]
    assert plan["confirm"]["money"] == {"currency": "JPY", "decimals": 0}


# ── Reads run by themselves ──────────────────────────────────────────────────────────────────────────────────────


def test_a_read_the_model_asked_for_runs_alone_and_its_result_goes_back():
    run("demo.item.create", name="Terraza")
    plan = turn(call("demo.item.list", {}))
    [result] = plan["append"]
    assert (result["role"], result["tool_call_id"]) == ("tool", "c1")
    assert "Terraza" in result["content"]
    assert plan["executed"] == [
        {
            "call_id": "c1",
            "name": "demo.item.list",
            "app": "demo",
            "app_name": "Demo",
            "screen": "",
            "kind": "query",
            "outcome": "ok",
            "code": "",
            "reason": {},
            # A read that hands no file (a CSV export does: base/tests/test_handed_files.py).
            "file": None,
        }
    ]
    assert (plan["confirm"], plan["pending"]) == (None, [])


def test_the_reads_asked_for_in_one_answer_all_run_in_the_same_turn_in_the_order_asked():
    """A model may ask for several tools in one answer: its reads run one after the other, without the person, and each
    result goes back by its call before the model is asked again."""
    run("demo.item.create", name="Terraza")
    listed, counted = call("demo.item.list", {}, "c1"), call("demo.item.open_count", {}, "c2")
    plan = turn(listed, counted)
    assert [(row["call_id"], row["outcome"]) for row in plan["executed"]] == [("c1", "ok"), ("c2", "ok")]
    assert [result["tool_call_id"] for result in plan["append"]] == ["c1", "c2"]
    assert "Terraza" in plan["append"][0]["content"]
    assert json.loads(plan["append"][1]["content"]) == {"count": 1}
    assert (plan["confirm"], plan["pending"], bool(plan["tools"])) == (None, [], True)


def test_a_read_asked_for_with_a_write_in_one_answer_runs_and_the_write_waits_for_its_card():
    listed, write = call("demo.item.list", {}, "c1"), call("demo.item.create", {"name": "Mesa 4"}, "c2")
    plan = turn(listed, write)
    assert [(row["call_id"], row["outcome"]) for row in plan["executed"]] == [("c1", "ok")]
    assert [result["tool_call_id"] for result in plan["append"]] == ["c1"]
    assert plan["confirm"]["operation"] == "demo.item.create"
    assert waiting(plan) == [write]
    assert "Mesa 4" not in items()


# ── A write waits for the person ─────────────────────────────────────────────────────────────────────────────────


def test_a_write_waits_for_its_card_and_changes_nothing_meanwhile():
    write = call("demo.item.create", {"name": "Mesa 4"})
    plan = turn(write)
    assert plan["confirm"]["operation"] == "demo.item.create"
    assert plan["confirm"]["risk"] == "normal"
    assert waiting(plan) == [write] and plan["pending"][0]["shown"]
    assert (plan["append"], plan["executed"]) == ([], [])
    assert "Mesa 4" not in items()


def test_a_write_its_operation_would_refuse_shows_no_card_and_the_model_hears_what_to_correct():
    """A card said what its write would refuse, the person typed the word, the write
    failed and the model asked again: two cards for one change. The data are checked before any card is drawn; the
    model hears which do not fit, field by field, and asks again with them corrected."""
    plan = turn(call("demo.item.create", {"name": "Mesa 4", "status": "abierto"}))
    assert (plan["confirm"], plan["pending"], plan["executed"]) == (None, [], [])
    told = json.loads(plan["append"][0]["content"])["error"]
    assert (told["code"], set(told["fields"])) == ("invalid_payload", {"status"})
    assert "Mesa 4" not in items()
    corrected = turn(call("demo.item.create", {"name": "Mesa 4", "status": "open"}))
    assert corrected["confirm"]["operation"] == "demo.item.create"


def test_the_card_carries_the_business_currency_for_its_amounts():
    """An amount in cents is painted in the business's currency, with its decimals."""
    plan = turn(call("demo.item.create", {"name": "Mesa 4"}))
    assert plan["confirm"]["money"] == {"currency": "EUR", "decimals": 2}


def test_the_yes_runs_the_write_as_the_person():
    write = call("demo.item.create", {"name": "Mesa 4"})
    plan = answered(write, decision={"call_id": "c1", "accepted": True})
    assert plan["executed"][0]["outcome"] == "ok"
    assert "Mesa 4" in items()
    assert json.loads(plan["append"][0]["content"])["name"] == "Mesa 4"


def test_the_no_runs_nothing_and_the_model_is_told():
    write = call("demo.item.create", {"name": "Mesa 4"})
    plan = turn(write, decision={"call_id": "c1", "accepted": False})
    assert plan["executed"][0]["outcome"] == "cancelled"
    assert json.loads(plan["append"][0]["content"])["error"]["code"] == "base.assistant_not_confirmed"
    assert "Mesa 4" not in items()


def test_a_dangerous_write_runs_only_with_the_word_typed():
    created = run("demo.item.create", name="Barra")
    delete = call("demo.item.delete", {"id": created["id"]})
    asked_card = turn(delete)["confirm"]
    assert (asked_card["risk"], asked_card["confirm_word"]) == ("high", "CONFIRMAR")
    wrong = turn(delete, decision={"call_id": "c1", "accepted": True, "typed": "CONFIRMA"})
    assert wrong["executed"][0]["outcome"] == "cancelled"
    assert "Barra" in items()
    right = answered(delete, decision={"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"})
    assert right["executed"][0]["outcome"] == "ok"
    assert "Barra" not in items()


def test_a_secret_reaches_the_browser_hidden_on_its_card_and_its_write_as_typed(monkeypatch):
    """The card the browser receives (and keeps while it waits)
    never carries a secret as typed; the yes runs the write with it."""
    received = []
    secret_set = dataclasses.replace(
        SECRET_SET, fn=lambda ctx, data: received.append(data.value.get_secret_value()) or {"name": data.name}
    )
    monkeypatch.setitem(registry, secret_set.name, secret_set)
    write = call(secret_set.name, {"name": "Banco", "value": "hunter2"})
    asked_card = turn(write)["confirm"]
    assert asked_card["operation"] == secret_set.name
    assert "hunter2" not in json.dumps(asked_card, ensure_ascii=False)
    plan = answered(write, decision={"call_id": "c1", "accepted": True})
    assert plan["executed"][0]["outcome"] == "ok"
    assert received == ["hunter2"]


# ── What a dangerous write will do, on its card (BASE-F98) ───────────────────────────────────────────────────────


def test_a_dangerous_card_carries_what_its_app_says_it_will_do_read_as_the_person(settle):
    """The expected cash of a close, the invoice a
    rectification issues… inside the card, before the word is typed; what the read hides is not there."""
    plan = turn(call("demo.item.settle", {"id": "7", "reason": "cierre"}))
    card = plan["confirm"]
    assert (card["operation"], card["confirm_word"], card["money"]) == ("demo.item.settle", "CONFIRMAR", {"currency": "EUR", "decimals": 2})
    assert [(field["name"], field["kind"], field["value"]) for field in card["preview"]] == [
        ("asked_by", "text", "ana"),
        ("name", "text", "Item 7"),
        ("total_cents", "money", 4200),
    ]
    assert (plan["executed"], plan["append"]) == ([], [])


def test_an_amount_its_preview_declares_signed_reaches_the_card_marked_so_and_no_other_does(monkeypatch):
    """The turn's card dropped the mark on its way out
    (its schema had no place for it), so a difference over still came without its «+»."""
    read = count_preview({"expected_balance": 11210, "difference": 13790})
    monkeypatch.setitem(registry, read.name, read)
    monkeypatch.setitem(registry, "demo.item.settle", declaring({"operation": read.name, "fields": ["expected_balance", "difference"]}))
    card = turn(call("demo.item.settle", {"id": "7", "reason": "cierre"}))["confirm"]
    assert [(field["name"], field["kind"], field["value"], field["signed"]) for field in card["preview"]] == [
        ("expected_balance", "money", 11210, False),
        ("difference", "money", 13790, True),
    ]
    assert [field["signed"] for field in card["fields"]] == [False, False]


def test_an_amount_of_a_preview_reaches_the_card_in_the_currency_its_read_answers(monkeypatch):
    """The turn's card keeps the currency of each
    amount of the preview (the read's, here złoty) beside the business's (euros) for what the write sends."""
    read = count_preview(
        {"note": "R1", "total_cents": -12100, "difference": 4200, "currency": "PLN", "currency_decimals": 2},
        PricedPreviewOut,
    )
    monkeypatch.setitem(registry, read.name, read)
    monkeypatch.setitem(registry, "demo.item.settle", declaring({"operation": read.name, "fields": ["note", "total_cents", "difference"]}))
    card = turn(call("demo.item.settle", {"id": "7", "reason": "cierre"}))["confirm"]
    pln = {"currency": "PLN", "decimals": 2}
    assert card["money"] == {"currency": "EUR", "decimals": 2}
    assert [(field["name"], field["kind"], field["signed"], field["money"]) for field in card["preview"]] == [
        ("note", "text", False, None),
        ("total_cents", "money", False, pln),
        ("difference", "money", True, pln),
    ]
    assert [field["money"] for field in card["fields"]] == [None, None]


class ListedIn(Schema):
    starts: list[datetime]
    codes: list[str]


LISTED = Operation(
    name="demo.item.settle",
    kind="command",
    permission="demo.manage",
    input=ListedIn,
    output=ListedIn,
    expose_api=False,
    ai={"description": "Books a demo item on several days."},
    fn=lambda ctx, data: data,
)


def test_a_list_said_item_by_item_reaches_the_card_marked_named_and_one_of_codes_does_not(monkeypatch):
    """The turn's card dropped the mark on its way out (its
    schema had no place for it), so the printers of a device, named on the server, reached the screen as «2 items»; a
    list of codes nobody names keeps saying how many."""
    monkeypatch.setitem(registry, LISTED.name, LISTED)
    arguments = {"starts": ["2026-11-02T09:00:00Z", "2026-11-09T09:00:00Z"], "codes": ["sale.sale.create"]}
    card = turn(call(LISTED.name, arguments))["confirm"]
    assert [(field["name"], field["kind"], field["named"]) for field in card["fields"]] == [
        ("starts", "list", True),
        ("codes", "list", False),
    ]


def test_a_card_whose_app_declares_no_preview_is_as_before():
    created = run("demo.item.create", name="Barra")
    assert turn(call("demo.item.delete", {"id": created["id"]}))["confirm"]["preview"] is None


def test_a_preview_that_cannot_be_read_shows_no_card_does_nothing_and_says_why(settle):
    """Nothing is confirmed blind: the write is not done and the model hears why (the read's own error) to tell the
    person, as when the write itself refuses; the person was never asked, so no receipt."""
    plan = turn(call("demo.item.settle", {"id": "gone"}))
    assert (plan["confirm"], plan["pending"], plan["executed"]) == (None, [], [])
    told = json.loads(plan["append"][0]["content"])["error"]
    assert (told["code"], told["message"]) == ("demo.item_not_found", "This item is not there any more.")


def test_a_preview_the_person_may_not_read_shows_no_card(settle):
    plan = turn(call("demo.item.settle", {"id": "7"}), permissions={"base.view_home", "demo.manage"})
    assert plan["confirm"] is None
    assert (plan["executed"][0]["outcome"], plan["executed"][0]["code"]) == ("refused", "permission_denied")


def said_on(card: dict) -> tuple[dict, dict]:
    """A dangerous write's card as the person reads it: its data, then what it will do (its preview)."""
    return (
        {field["name"]: field["value"] for field in card["fields"]},
        {field["name"]: field["value"] for field in card["preview"]},
    )


def test_taking_a_pin_away_names_whose_it_is_once_with_their_address(make_user):
    """Base's own: the card of «Remove the PIN» named the person by the id the model sent («saas:3»); then twice, as the
    person it acts on and again in what it will do (hub#2654)."""
    make_user("saas:3", host=A.key, role=Membership.Role.EMPLOYEE, first_name="Eva", last_name="Gil", email="eva@example.com")
    admin = {"base.view_home", "base.administer_hub", VIEW_TEAM_CONTACT}
    card = turn(call("base.person.pin_remove", {"person": "saas:3"}), permissions=admin)["confirm"]
    assert said_on(card) == ({"person": "Eva Gil"}, {"email": "eva@example.com"})


def test_the_card_names_the_person_without_their_address_to_who_does_not_see_the_teams_contact(make_user):
    make_user("saas:3", host=A.key, role=Membership.Role.EMPLOYEE, first_name="Eva", last_name="Gil", email="eva@example.com")
    without_contact = {"base.view_home", "base.administer_hub"}
    card = turn(call("base.person.pin_remove", {"person": "saas:3"}), permissions=without_contact)["confirm"]
    assert said_on(card) == ({"person": "Eva Gil"}, {})


@pytest.mark.parametrize("name", ["base.app.enable", "base.app.disable", "base.app.retry"])
def test_turning_an_app_on_or_off_names_it_on_its_card(name):
    """hub#539: «Activa la app de reservas» showed «online_booking», and Reservas online was the one confirmed."""
    admin = {"base.view_home", "base.administer_hub"}
    plan = turn(call(name, {"app": "online_booking"}), permissions=admin)
    along = {"base.app.disable": [("along", "Citas y Servicios se desactivan con ella: solo las necesitaba Reservas online.")]}
    shown = [(field["name"], field["value"]) for field in plan["confirm"]["fields"]]
    assert shown == [("app", "Reservas online"), *along.get(name, [])]
    assert plan["executed"] == []


@pytest.mark.parametrize("name", ["base.app.enable", "base.app.disable", "base.app.retry"])
def test_a_name_that_fits_several_apps_shows_no_card_and_the_model_asks_which(name):
    """«reserva» is Reservas and Reservas online: nothing to confirm blind; the model hears both names to ask."""
    admin = {"base.view_home", "base.administer_hub"}
    plan = turn(call(name, {"app": "reserva"}), permissions=admin)
    assert (plan["confirm"], plan["pending"], plan["executed"]) == (None, [], [])
    told = json.loads(plan["append"][0]["content"])["error"]
    assert told["code"] == "base.app_ambiguous"
    assert "Reservas online" in told["message"] and "Reservas," in told["message"]


@pytest.mark.parametrize("name", ["base.app.enable", "base.app.disable", "base.app.retry"])
def test_a_name_that_is_no_apps_shows_no_card(name):
    """A name of no app put an empty card up, and the yes ended in a 404: it goes back to the model before any card."""
    admin = {"base.view_home", "base.administer_hub"}
    plan = turn(call(name, {"app": "nope"}), permissions=admin)
    assert (plan["confirm"], plan["pending"], plan["executed"]) == (None, [], [])
    assert json.loads(plan["append"][0]["content"])["error"]["code"] == "not_found"


def test_each_write_of_a_chain_asks_its_own_yes():
    first = call("demo.item.create", {"name": "Uno"}, "c1")
    second = call("demo.item.create", {"name": "Dos"}, "c2")
    plan = answered(first, second, decision={"call_id": "c1", "accepted": True})
    assert [row["outcome"] for row in plan["executed"]] == ["ok"]
    assert plan["confirm"]["fields"][0]["value"] == "Dos"
    assert waiting(plan) == [second]
    assert "Uno" in items() and "Dos" not in items()


def test_a_no_to_the_first_of_two_writes_asked_in_one_answer_cancels_that_one_alone():
    """Two changes asked for in one answer show their cards one after the other: a «no» to the first cancels it alone,
    and the second still waits for its own answer, which runs it."""
    first = call("demo.item.create", {"name": "Uno"}, "c1")
    second = call("demo.item.create", {"name": "Dos"}, "c2")
    plan = answered(first, second, decision={"call_id": "c1", "accepted": False})
    assert [(row["call_id"], row["outcome"]) for row in plan["executed"]] == [("c1", "cancelled")]
    assert plan["confirm"]["fields"][0]["value"] == "Dos"
    assert waiting(plan) == [second]
    assert items() == []
    ran = turn(*plan["pending"], decision={"call_id": "c2", "accepted": True})
    assert [(row["call_id"], row["outcome"]) for row in ran["executed"]] == [("c2", "ok")]
    assert items() == ["Dos"]


def test_a_yes_for_the_second_of_two_writes_asked_in_one_answer_runs_neither_while_the_first_waits():
    """A yes names the call of its card: one for the second change while the first's card waits runs nothing, and the
    first's card is shown again."""
    first = call("demo.item.create", {"name": "Uno"}, "c1")
    second = call("demo.item.create", {"name": "Dos"}, "c2")
    plan = answered(first, second, decision={"call_id": "c2", "accepted": True})
    assert (plan["executed"], plan["append"]) == ([], [])
    assert plan["confirm"]["fields"][0]["value"] == "Uno"
    assert waiting(plan) == [first, second]
    assert items() == []


def test_stop_cancels_this_write_and_the_rest_of_the_chain():
    first = call("demo.item.create", {"name": "Uno"}, "c1")
    read = call("demo.item.list", {}, "c2")
    second = call("demo.item.create", {"name": "Dos"}, "c3")
    plan = turn(first, read, second, decision={"call_id": "c1", "accepted": False, "stop": True})
    assert [row["outcome"] for row in plan["executed"]] == ["cancelled", "cancelled", "cancelled"]
    assert [result["tool_call_id"] for result in plan["append"]] == ["c1", "c2", "c3"]
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert items() == []


# ── What the person may not do is not done ───────────────────────────────────────────────────────────────────────


def test_the_receipt_names_where_it_happened_in_the_persons_language():
    """The receipt under the answer says it as the card does: an app by its name, the platform by its screen («No se
    hizo, cancelado: Cambiar en Ajustes»), never «Base»."""
    pin = call("base.access.settings_update", {"pin_length": 6})
    plan = turn(pin, decision={"call_id": "c1", "accepted": False}, permissions={"base.view_home", "base.administer_hub"})
    assert (plan["executed"][0]["outcome"], plan["executed"][0]["app_name"]) == ("cancelled", "Ajustes")
    written = answered(call("demo.item.create", {"name": "Mesa 4"}), decision={"call_id": "c1", "accepted": True})
    assert written["executed"][0]["app_name"] == "Demo"


def test_the_receipt_carries_the_platforms_screen_by_its_key_for_the_screen_to_name_it_in_its_own_language():
    """A receipt kept from a turn in English, read once the person had switched to Spanish, said «No se hizo,
    cancelado: Rectificar en Invoicing» — its name came written in the turn's language. The platform's screen goes by
    its key too (``screen``), the one the screen names in its own language; an app's, none (its menu names it)."""
    admin = {"base.view_home", "base.administer_hub"}
    pin = turn(call("base.access.settings_update", {"pin_length": 6}), decision={"call_id": "c1", "accepted": False}, permissions=admin)
    assert (pin["executed"][0]["app"], pin["executed"][0]["screen"]) == ("base", "settings")
    written = answered(call("demo.item.create", {"name": "Mesa 4"}), decision={"call_id": "c1", "accepted": True})
    assert (written["executed"][0]["app"], written["executed"][0]["screen"]) == ("demo", "")


def test_a_tool_that_does_not_exist_is_refused_with_its_own_name():
    plan = turn({"call_id": "c1", "name": "demo__item__explode", "arguments": "{}"}, permissions=EMPLOYEE)
    assert (plan["executed"][0]["name"], plan["executed"][0]["app"], plan["executed"][0]["kind"]) == ("demo__item__explode", "", "")


def test_a_tool_this_person_was_not_offered_is_refused_and_writes_nothing():
    write = call("demo.item.create", {"name": "Mesa 4"})
    plan = turn(write, decision={"call_id": "c1", "accepted": True}, permissions=EMPLOYEE)
    assert (plan["executed"][0]["outcome"], plan["executed"][0]["code"]) == ("refused", "not_available")
    # The receipt names what was refused, as the person's panel says it («Not done, not allowed: Create in Demo»).
    assert (plan["executed"][0]["name"], plan["executed"][0]["app"], plan["executed"][0]["kind"]) == (
        "demo.item.create",
        "demo",
        "command",
    )
    assert plan["confirm"] is None
    assert "Mesa 4" not in items()


def test_a_write_the_assistant_runs_for_one_business_never_lands_in_another(hub_a, hub_b):
    """Two businesses with a database each, as production (no fallback on the shared one)."""
    write = call("demo.item.create", {"name": "Solo en A"})
    op = get("base.assistant.turn")
    as_a = OperationContext(scope=Scope("host", hub_a.slug), actor="ana", permissions=MANAGER, language="es")
    data = {"messages": [ASK, asked(write)], "pending": [write]}
    with context.use_hub(hub_a):
        drawn = op(as_a, op.input.model_validate(data)).model_dump(mode="json")
        yes = {**data, "pending": drawn["pending"], "decision": {"call_id": "c1", "accepted": True}}
        assert op(as_a, op.input.model_validate(yes)).executed[0].outcome == "ok"

    def listed(hub):
        read = get("demo.item.list")
        as_hub = OperationContext(scope=Scope("host", hub.slug), actor="ana", permissions=MANAGER)
        with context.use_hub(hub):
            return [row.name for row in read(as_hub, read.input()).rows]

    assert listed(hub_a) == ["Solo en A"]
    assert listed(hub_b) == []


# ── A loop is cut ────────────────────────────────────────────────────────────────────────────────────────────────


def answered_rounds(count):
    """The person's request and ``count`` rounds of tools, each already answered."""
    messages = [ASK]
    for at in range(count):
        read = call("demo.item.list", {}, f"r{at}")
        messages += [asked(read), {"role": "tool", "tool_call_id": f"r{at}", "content": "{}"}]
    return messages


def test_before_its_last_round_the_model_still_has_its_tools():
    plan = run("base.assistant.turn", messages=answered_rounds(shared.MAX_ROUNDS - 1))
    assert plan["tools"]
    assert LAST_ROUND not in plan["instructions"]


def test_on_its_last_round_the_model_answers_without_tools():
    plan = run("base.assistant.turn", messages=answered_rounds(shared.MAX_ROUNDS))
    assert (plan["stop"], plan["tools"]) == ("", [])
    assert LAST_ROUND in plan["instructions"]


def test_the_reads_of_the_last_round_run_before_the_model_answers_without_tools():
    last = call("demo.item.list", {}, "last")
    messages = [*answered_rounds(shared.MAX_ROUNDS - 1), asked(last)]
    plan = run("base.assistant.turn", messages=messages, pending=[last])
    assert plan["executed"][0]["outcome"] == "ok"
    assert (plan["stop"], plan["tools"]) == ("", [])


def answered_writes(messages, count):
    """``messages`` and ``count`` rounds more, each a write the person said yes to: a model that asks for one change
    at a time takes a round for each."""
    for at in range(count):
        write = call("demo.item.create", {"name": f"Mesa {at}"}, f"w{at}")
        messages = [*messages, asked(write), {"role": "tool", "tool_call_id": f"w{at}", "content": "{}"}]
    return messages


def test_a_read_and_a_whole_week_of_days_fit_in_one_request():
    """«We open Tuesday to Sunday from 12:00 to 23:30 and we're closed on Mondays»: a read and a change per day is a
    normal request, not a loop. After the seventh day the model still has its tools and nothing stops."""
    plan = run("base.assistant.turn", messages=answered_writes(answered_rounds(1), 7))
    assert plan["tools"]
    assert (plan["stop"], LAST_ROUND in plan["instructions"]) == ("", False)


def test_two_reads_and_six_changes_fit_in_one_request():
    """Six categories of the menu sent to the bar or the kitchen, after reading the categories and the stations."""
    plan = run("base.assistant.turn", messages=answered_writes(answered_rounds(2), 6))
    assert (bool(plan["tools"]), plan["stop"]) == (True, "")


def out_of_steps(content: str) -> bool:
    return json.loads(content)["error"]["code"] == "base.assistant_out_of_steps"


@pytest.mark.parametrize("late", [call("demo.item.create", {"name": "Mesa 4"}), call("demo.item.list", {})])
def test_a_tool_the_model_asks_for_past_its_last_round_never_runs_and_the_model_answers(late):
    """The last round offers no tool, and a model may still ask for one. It runs nothing and shows no card (nor a
    receipt: nothing was shown to the person): the model hears it has no steps left and answers with what was done and
    what is left, instead of the request stopping with no answer."""
    plan = turn(late, messages=[*answered_rounds(shared.MAX_ROUNDS), asked(late)])
    assert (plan["confirm"], plan["executed"], plan["pending"]) == (None, [], [])
    (told,) = plan["append"]
    assert told["tool_call_id"] == "c1"
    assert out_of_steps(told["content"])
    assert (plan["stop"], plan["tools"]) == ("", [])
    assert LAST_ROUND in plan["instructions"]
    assert items() == []


def test_after_its_first_try_past_the_last_round_the_model_still_gets_to_answer():
    plan = run("base.assistant.turn", messages=answered_rounds(shared.MAX_ROUNDS + 1))
    assert (plan["stop"], plan["tools"]) == ("", [])
    assert LAST_ROUND in plan["instructions"]


def test_a_model_that_still_asks_for_tools_after_hearing_it_has_none_left_is_stopped_and_the_turn_says_why():
    plan = run("base.assistant.turn", messages=answered_rounds(shared.MAX_ROUNDS + 2))
    assert plan["stop"] == "assistant.too_many_steps"


def test_on_its_last_round_a_write_still_waits_for_the_answer_to_its_card():
    write = call("demo.item.create", {"name": "Mesa 4"})
    plan = turn(write, messages=[*answered_rounds(shared.MAX_ROUNDS - 1), asked(write)])
    assert plan["confirm"] is not None
    assert plan["stop"] == ""


def test_on_its_last_round_the_model_still_hears_that_the_person_stopped():
    write = call("demo.item.create", {"name": "Mesa 4"})
    stop = {"call_id": "c1", "accepted": False, "stop": True}
    plan = turn(write, messages=[*answered_rounds(shared.MAX_ROUNDS - 1), asked(write)], decision=stop)
    assert plan["executed"][0]["outcome"] == "cancelled"
    assert plan["stop"] == ""


def test_a_request_the_person_stopped_on_its_last_round_is_still_on_its_last_round():
    """«Cancel all» gives the request no rounds back: the model hears that the person stopped and answers, with no
    tools to go on with."""
    write = call("demo.item.create", {"name": "Mesa 4"})
    stop = {"call_id": "c1", "accepted": False, "stop": True}
    plan = turn(write, messages=[*answered_rounds(shared.MAX_ROUNDS - 1), asked(write)], decision=stop)
    assert (plan["stop"], plan["tools"]) == ("", [])
    assert LAST_ROUND in plan["instructions"]


def test_every_tool_asked_for_at_once_past_the_last_round_hears_that_it_did_not_run():
    """A model that asks for several tools in one message gets an answer to each: a request left with none is one the
    gateway refuses."""
    late = [call("demo.item.create", {"name": "Mesa 4"}, "c1"), call("demo.item.list", {}, "c2")]
    plan = turn(*late, messages=[*answered_rounds(shared.MAX_ROUNDS), asked(*late)])
    assert [told["tool_call_id"] for told in plan["append"]] == ["c1", "c2"]
    assert all(out_of_steps(told["content"]) for told in plan["append"])
    assert (plan["executed"], plan["pending"], items()) == ([], [], [])


# ── The setup ────────────────────────────────────────────────────────────────────────────────────────────────────


def test_in_setup_the_turn_reads_the_checklist_again_for_the_model():
    """In Spanish the list is named as the Home names it in Spanish, never by its English title."""
    plan = run("base.assistant.turn", messages=[ASK], setup=True)
    assert "«Termina de configurar tu negocio»" in plan["instructions"]
    assert "Finish setting up" not in plan["instructions"]
    assert "Termina de configurar" not in run("base.assistant.turn", messages=[ASK])["instructions"]


# ── The gateway's doors ──────────────────────────────────────────────────────────────────────────────────────────


def test_the_allowance_of_the_month(gateway):
    gateway.reply("/internal/assistant/usage", json={"used": 25, "limit": 30, "resets_at": "2026-11-01T00:00:00Z", "demo": False})
    usage = run("base.assistant.usage", EMPLOYEE)
    assert usage == {"used": 25, "limit": 30, "resets_at": "2026-11-01T00:00:00Z", "demo": False}


def test_an_allowance_that_cannot_be_read_is_an_error_never_a_number(gateway):
    with pytest.raises(OperationError) as caught:
        run("base.assistant.usage", EMPLOYEE)
    assert (caught.value.status, caught.value.code) == (503, "base.assistant_unavailable")


def test_a_report_of_a_bad_answer(gateway):
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    answer = run("base.assistant.report", EMPLOYEE, message_id="m1", reason="incorrect", comment="", question="q", answer="a")
    assert answer == {"sent": True, "duplicate": False}


def test_a_report_says_whether_its_answer_came_from_the_web(gateway):
    """hub#870: erplora.com does not mail an answer that may quote pages of the web; the browser says it."""
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    run("base.assistant.report", EMPLOYEE, message_id="m1", reason="incorrect", question="q", answer="a", web=True)
    assert gateway.sent("/internal/assistant/report")[0].body["web"] is True


def test_a_report_that_could_not_leave_says_so(gateway):
    gateway.reply("/internal/assistant/report", status=503, json={"error": {"code": "assistant.report_not_sent", "message": "x"}})
    with pytest.raises(OperationError) as caught:
        run("base.assistant.report", EMPLOYEE, message_id="m1", reason="other", answer="a")
    assert (caught.value.status, caught.value.code) == (503, "base.assistant_report_not_sent")


def test_a_dictation_becomes_text_and_nothing_runs(gateway):
    gateway.reply("/internal/speech/transcribe", json={"text": "crea el elemento Mesa 4", "language": "es"})
    text = run("base.assistant.transcribe", EMPLOYEE, audio="UklGRg==", mime_type="audio/webm", language="es")
    assert text == {"text": "crea el elemento Mesa 4", "language": "es"}
    assert "Mesa 4" not in items()


def test_a_dictation_too_long_is_said(gateway):
    gateway.reply("/internal/speech/transcribe", status=413, json={"error": {"code": "payload_too_large", "message": "x"}})
    with pytest.raises(OperationError) as caught:
        run("base.assistant.transcribe", EMPLOYEE, audio="UklGRg==", mime_type="audio/webm")
    assert (caught.value.status, caught.value.code) == (413, "base.assistant_audio_too_long")


# ── A dangerous write that names no record never runs, whatever the browser answers ──────────────────────────────


def test_a_blocked_write_does_not_run_even_with_a_yes_and_the_word_typed():
    """The card said «not from the chat»; a yes with the word typed (a browser that ignores ``blocked``) runs nothing."""
    permissions = frozenset({"base.view_home", "appointment.*"})
    delete_all = call("appointment.appointment.bulk_delete", {"ids": []})
    card = turn(delete_all, permissions=permissions)["confirm"]
    assert card["blocked"] is True
    plan = turn(delete_all, decision={"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"}, permissions=permissions)
    assert (plan["executed"][0]["outcome"], plan["executed"][0]["code"]) == ("cancelled", "base.assistant_not_from_chat")
    assert json.loads(plan["append"][0]["content"])["error"]["code"] == "base.assistant_not_from_chat"
    assert plan["confirm"] is None


# ── The screens the assistant may link are the person's ──────────────────────────────────────────────────────────


def test_the_system_screen_is_linked_only_to_who_administers():
    assert "](/system)" in run("base.assistant.turn", {"base.view_home", "base.administer_hub"}, messages=[ASK])["instructions"]
    assert "/system" not in run("base.assistant.turn", EMPLOYEE, messages=[ASK])["instructions"]


def test_the_files_screen_is_linked_to_who_sees_the_files():
    """BASE-F72: «Files» is a screen of the platform; the old panel could name it but never link it."""
    text = run("base.assistant.turn", {"base.view_home", "base.view_files"}, messages=[ASK])["instructions"]
    assert "[Archivos](/files)" in text
    assert "/files" not in run("base.assistant.turn", EMPLOYEE, messages=[ASK])["instructions"]



def test_the_employees_screen_is_linked_as_the_menu_shows_it():
    """BASE-F77…F91: «Employees» is in everybody's menu, so the assistant may link it to everybody."""
    assert "[Empleados](/employees)" in run("base.assistant.turn", EMPLOYEE, messages=[ASK])["instructions"]

# ── What waits on erplora.com holds no transaction meanwhile ──────────────────────────────────────────────────────

GATEWAY_CALLS = [
    ("base.assistant.usage", "/internal/assistant/usage", {"used": 1, "limit": 30, "resets_at": None, "demo": False}, {}),
    (
        "base.assistant.report",
        "/internal/assistant/report",
        {"sent": True, "duplicate": False},
        {"message_id": "m1", "reason": "incorrect", "answer": "a"},
    ),
    (
        "base.assistant.transcribe",
        "/internal/speech/transcribe",
        {"text": "hola", "language": "es"},
        {"audio": "UklGRg==", "mime_type": "audio/webm"},
    ),
]


@HUB_DB_COMMITTED
@pytest.mark.parametrize(("operation_name", "path", "answer", "data"), GATEWAY_CALLS)
def test_waiting_for_erplora_com_holds_no_transaction(gateway, monkeypatch, operation_name, path, answer, data):
    """Up to 15 s of waiting inside a transaction would hold the hub's connection (and, on the Free plan, its one
    transaction at a time), so the till would wait too: while the gateway answers, none is open."""
    gateway.reply(path, json=answer)
    seen = []
    post = assistant.gateway._post

    def probe(*args, **kwargs):
        seen.append(any(connection.in_atomic_block for connection in connections.all()))
        return post(*args, **kwargs)

    monkeypatch.setattr(assistant.gateway, "_post", probe)
    run(operation_name, EMPLOYEE, **data)
    assert seen == [False]


def test_a_turn_reads_the_hubs_own_words():
    """In the Hub a «cuenta» is a table's open check (Sales' ``assistant_synonyms``): the turn offers the read of a
    check among its first tools, as the assistant's QA ranks it (base/tests/test_assistant_asks.py), never at 14."""
    asked = {"role": "user", "content": "¿qué hay en la cuenta de la mesa 6?"}
    plan = run("base.assistant.turn", {"*"}, messages=[asked])
    assert shared.tool_name("sale.order.get") in [tool["name"] for tool in plan["tools"]][:10]


def test_a_turn_names_the_role_of_the_business_that_rules_over_the_membership(make_user):
    luis = make_user("saas:6", host=A.key, role=Membership.Role.EMPLOYEE)
    held_by(luis, a_role("Cajero sin anulaciones", base__view_home=ON))

    said = run("base.assistant.turn", actor=luis, messages=[ASK])["instructions"]

    assert "You talk to the «Cajero sin anulaciones» of this business" in said
    assert "«Empleado»" not in said


def test_a_turn_names_the_owner_whatever_role_their_row_names(make_user):
    olga = make_user("saas:1", host=A.key, role=Membership.Role.OWNER)
    held_by(olga, a_role("Cajero sin anulaciones", base__view_home=ON))

    said = run("base.assistant.turn", actor=olga, messages=[ASK])["instructions"]

    assert "You talk to the «Propietario» of this business" in said
    assert "Cajero sin anulaciones" not in said
