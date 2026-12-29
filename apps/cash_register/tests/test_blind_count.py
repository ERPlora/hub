"""The blind count over every reading of the open session (CASH_REGISTER-F07): whoever may not see the expected cash
finds no figure that gives it, neither the expected itself nor what a colleague counted, which is the expected too when
the drawer adds up. Their own counts they do see: they counted them.
"""

import json
from collections.abc import Iterator

import pytest
from django.test import Client
from live.context import OperationContext
from live.errors import OperationError
from live.live_registry import live_registry
from live.operations import get as operation
from live.operations import registry

from apps.cash_register import events
from apps.cash_register.models import Count
from apps.cash_register.tests.conftest import HUB_DB, charge, ctx_for, open_session, run, void
from apps.cash_register.tests.test_integration_assistant import call, turn
from apps.cash_register.tests.test_queries_ownership import get, post
from base.api_keys import KeyCaller

pytestmark = HUB_DB

#: A 100.00 € float and 10.50 € of coffee: what the drawer should hold, and what the manager counts in it.
FLOAT, SOLD, EXPECTED = 10000, 1050, 11050
COUNTED = {"bills": {"50": 2, "10": 1}, "coins": {"0.50": 1}}
#: What Ana counts, which is hers to see.
HERS = 9900


@pytest.fixture
def people(make_user):
    """Two employees with the same name, Ana and another Ana, and Marta, the manager."""
    made = {}
    for username, name, role in (
        ("ana", "Ana", "hub_employee"),
        ("ana2", "Ana", "hub_employee"),
        ("marta", "Marta", "hub_manager"),
    ):
        user = make_user(username, role=role)
        user.first_name, user.last_name = name, "Ruiz"
        user.save()
        made[username] = user
    return made


def as_(user, role: str = "hub_employee") -> OperationContext:
    return ctx_for(role, actor=user)


def client_of(user) -> Client:
    client = Client()
    client.force_login(user)
    return client


def blind(on: bool = True) -> None:
    run("cash_register.settings.update", {"require_blind_count": on})


@pytest.fixture
def shift(coffee, people):
    """The open session with its sales and two counts of it: the manager's, which adds up, and then Ana's."""
    session = open_session(FLOAT)
    charge("7")
    run("cash_register.count.add", {"denominations": COUNTED}, as_(people["marta"], "hub_manager"))
    run("cash_register.count.add", {"total": HERS}, as_(people["ana"]))
    return session


def totals(ctx: OperationContext, session, **params) -> tuple[int, list[int]]:
    page = run("cash_register.count.list", {"session_id": str(session.id), **params}, ctx)
    return page.total, [row.total for row in page.rows]


# ── The counts ─────────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_blind_count_lists_the_cashier_only_their_own_counts(shift, people):
    blind()
    assert totals(as_(people["ana"]), shift) == (1, [HERS])
    # Whoever may see the expected notices nothing.
    assert totals(as_(people["marta"], "hub_manager"), shift) == (2, [HERS, EXPECTED])


def test_the_pages_and_the_total_say_nothing_of_the_counts_that_are_not_theirs(shift, people):
    blind()
    ana = as_(people["ana"])
    assert totals(ana, shift, sort="total", dir="desc", limit=1) == (1, [HERS])
    assert totals(ana, shift, limit=1, offset=1) == (1, [])


def test_a_colleague_with_the_same_name_is_still_someone_else(shift, people):
    blind()
    assert totals(as_(people["ana2"]), shift) == (0, [])


def test_whoever_has_no_one_behind_and_may_not_see_the_expected_reads_no_count(shift):
    # Also a count of before the account was kept: it is no one's.
    Count.objects.filter(total=HERS).update(counted_by_username="")
    blind()
    assert totals(ctx_for("hub_employee", actor="flow_run:1"), shift) == (0, [])


def test_a_key_reads_and_records_the_counts_of_whoever_made_it(shift, people):
    blind()
    permissions = ctx_for("hub_employee").permissions
    key = KeyCaller(
        key_id="k1", name="Shop", prefix="erpk_live_ab", permissions=permissions, owner="ana", maker_holds=permissions
    )
    ctx = ctx_for("hub_employee", actor=key)
    run("cash_register.count.add", {"total": 5000}, ctx)
    assert totals(ctx, shift) == (2, [5000, HERS])
    assert totals(as_(people["ana"]), shift) == (2, [5000, HERS])


def test_with_the_setting_off_or_the_session_closed_every_count_is_there(shift, people):
    ana, everything = as_(people["ana"]), (2, [HERS, EXPECTED])
    assert totals(ana, shift) == everything
    blind()
    run("cash_register.session.close", {"closing_balance": HERS}, ana)
    # A new blind session beside it changes nothing of the closed one.
    opened = open_session(FLOAT)
    run("cash_register.count.add", {"total": FLOAT}, as_(people["marta"], "hub_manager"))
    assert totals(ana, shift) == everything
    assert totals(ana, opened) == (0, [])


def test_over_http_the_cashier_gets_only_their_own_counts_until_the_session_closes(shift, people):
    blind()
    ana = client_of(people["ana"])

    def listed() -> tuple[int, list[int]]:
        page = get(ana, "/cash_register/counts", session_id=str(shift.id)).json()
        return page["total"], [row["total"] for row in page["rows"]]

    assert listed() == (1, [HERS])
    assert post(ana, "/cash_register/sessions/close", {"closing_balance": HERS}).status_code == 200
    assert listed() == (2, [HERS, EXPECTED])


def test_the_assistant_is_told_neither_a_colleagues_count_nor_that_there_is_none(coffee, people):
    session = open_session(FLOAT)
    run("cash_register.count.add", {"denominations": COUNTED}, as_(people["marta"], "hub_manager"))
    asks = call("cash_register.count.list", {"session": session.number})

    def told(role: str) -> dict:
        return json.loads(turn(asks, role=role)["append"][0]["content"])

    assert "only_theirs" not in told("hub_employee")
    blind()
    answer = told("hub_employee")
    assert (answer["total"], answer["rows"]) == (0, [])
    assert "only_theirs" in answer
    assert "110,50" in json.dumps(told("hub_manager"), ensure_ascii=False)


def test_the_setting_and_the_close_re_run_the_lists_the_blind_count_cuts():
    for event in (events.SETTINGS_UPDATED, events.SESSION_CLOSED):
        assert {"cash_register.count.list", "cash_register.movement.list"} <= live_registry.affected([event]), event


# ── Every reading ──────────────────────────────────────────────────────────────────────────────────────────────────

#: What each read of the app is asked for the open session: a new read is added here, or the test below fails.
READS = {
    "cash_register.settings.get": lambda session: {},
    "cash_register.register.list": lambda session: {},
    "cash_register.register.get": lambda session: {"register_id": str(session.register_id)},
    "cash_register.register.find": lambda session: {"register_id": str(session.register_id)},
    "cash_register.session.list": lambda session: {},
    "cash_register.session.current": lambda session: {},
    "cash_register.session.get": lambda session: {"session_id": str(session.id)},
    "cash_register.session.closing_summary": lambda session: {"closing_balance": 5000},
    "cash_register.session.find": lambda session: {},
    "cash_register.session.drawer": lambda session: {},
    "cash_register.session.next_auto_close": lambda session: {},
    "cash_register.movement.list": lambda session: {"session_id": str(session.id)},
    "cash_register.count.list": lambda session: {"session_id": str(session.id)},
    "cash_register.currency.get": lambda session: {},
}
#: The reads that give whoever may see the expected one of the figures below.
TELLING = {
    "cash_register.session.list",
    "cash_register.session.current",
    "cash_register.session.get",
    "cash_register.session.closing_summary",
    "cash_register.movement.list",
    "cash_register.count.list",
}


def leaves(value) -> Iterator[object]:
    if isinstance(value, dict):
        for each in value.values():
            yield from leaves(each)
    elif isinstance(value, list):
        for each in value:
            yield from leaves(each)
    else:
        yield value


def tells(name: str, session, ctx: OperationContext) -> bool:
    """Whether the read ``name`` gives ``ctx`` the expected, a figure that adds up to it, or the manager's count."""
    op = operation(name)
    try:
        answer = op(ctx, op.input.model_validate(READS[name](session))).model_dump(mode="json")
    except OperationError:
        return False
    given = {leaf for leaf in leaves(answer) if isinstance(leaf, int) and not isinstance(leaf, bool)}
    return bool(given & {EXPECTED, SOLD, EXPECTED - 5000, 5000 - EXPECTED}) or json.dumps(COUNTED) in json.dumps(answer)


def test_no_read_of_the_app_gives_the_cashier_the_expected_nor_a_colleagues_count(coffee, people):
    reads = {op.name for op in registry.values() if op.app_label == "cash_register" and op.kind == "query"}
    assert reads == set(READS)
    register = run("cash_register.register.create", {"name": "Bar"})
    session = open_session(FLOAT, register_id=str(register.id))
    charge("7")
    void(charge("1"))
    run("cash_register.count.add", {"denominations": COUNTED}, as_(people["marta"], "hub_manager"))
    blind()
    assert {name for name in reads if tells(name, session, as_(people["marta"], "hub_manager"))} == TELLING
    assert {name for name in reads if tells(name, session, as_(people["ana"]))} == set()
