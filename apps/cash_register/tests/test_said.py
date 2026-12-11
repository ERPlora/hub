"""The reads that find what a write of the cash register takes by the words a person said, as that write finds it: the
session a count, a cash in or out or a close goes to, the drawer a session opens at and the drawer a change renames or
turns on or off. One found, several or none; nothing said finds what the write takes then (hub#3364)."""

import pytest
from django.apps import apps
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied

from apps.cash_register.tests.conftest import HUB_DB, A, open_session, run

pytestmark = HUB_DB

#: Each read, with what a person says of its record.
READS = {
    "cash_register.session.find": {},
    "cash_register.session.drawer": {"register_name": "Barra"},
    "cash_register.register.find": {"register_name": "Barra"},
}


@pytest.fixture
def drawers():
    """«Barra» and «Barra terraza», active, and «Cocina», turned off."""
    made = {key: run("cash_register.register.create", {"name": name}) for key, name in (
        ("bar", "Barra"), ("terrace", "Barra terraza"), ("kitchen", "Cocina"),
    )}
    run("cash_register.register.update", {"register_id": str(made["kitchen"].id), "is_active": False})
    return made


@pytest.fixture
def shifts(drawers):
    """A shift of today closed at the bar, and the one open there now."""
    closed = open_session(register_id=str(drawers["bar"].id))
    run("cash_register.session.close", {"closing_balance": 10000})
    return {"closed": closed, "open": open_session(register_id=str(drawers["bar"].id))}


def found(read: str, data: dict) -> tuple:
    answer = run(read, data)
    return answer.id, getattr(answer, "number", None) or answer.name


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound)) as refusal:
        run(read, data)
    return refusal.value.code


# ── The session a count, a cash in or out or a close goes to ──────────────────────────────────────────────────────────


def test_the_session_said_by_its_number_is_found_and_none_said_is_the_open_one(shifts):
    shift = shifts["open"]
    assert found("cash_register.session.find", {"session": shift.number}) == (shift.id, shift.number)
    assert found("cash_register.session.find", {"session_id": str(shift.id), "session": "S-991231-0042"}) == (
        shift.id,
        shift.number,
    )
    assert found("cash_register.session.find", {}) == (shift.id, shift.number)


def test_part_of_a_number_several_sessions_hold_finds_none_of_them(shifts):
    assert shifts["closed"].number[:-1] == shifts["open"].number[:-1]  # positive control: both hold it
    assert refused("cash_register.session.find", {"session": shifts["open"].number[:-1]}) == "cash_register.session_not_found"


def test_a_number_no_session_has_or_a_closed_session_is_refused(shifts):
    assert refused("cash_register.session.find", {"session": "S-991231-0042"}) == "cash_register.session_not_found"
    assert refused("cash_register.session.find", {"session": shifts["closed"].number}) == "cash_register.session_not_open"


def test_with_no_shift_open_none_said_has_no_session_to_go_to(drawers):
    assert refused("cash_register.session.find", {}) == "cash_register.no_open_session"


# ── The drawer a session opens at ─────────────────────────────────────────────────────────────────────────────────────


def test_the_drawer_a_session_opens_at_is_found_by_its_name_as_the_drawers_write_it(drawers):
    bar = drawers["bar"]
    assert found("cash_register.session.drawer", {"register_name": "barra"}) == (bar.id, "Barra")
    assert found("cash_register.session.drawer", {"register_id": str(bar.id), "register_name": "Patio"}) == (bar.id, "Barra")


def test_a_name_several_drawers_hold_none_has_or_a_drawer_turned_off_finds_none(drawers):
    for said in ("barr", "Patio", "Cocina"):
        assert refused("cash_register.session.drawer", {"register_name": said}) == "cash_register.register_not_found", said


def test_none_said_is_the_only_active_drawer_or_none_when_there_are_several(drawers):
    assert found("cash_register.session.drawer", {}) == (None, "")
    run("cash_register.register.update", {"register_id": str(drawers["terrace"].id), "is_active": False})
    assert found("cash_register.session.drawer", {}) == (drawers["bar"].id, "Barra")


# ── The drawer a change takes ─────────────────────────────────────────────────────────────────────────────────────────


def test_the_drawer_a_change_takes_is_found_by_its_name_also_when_it_is_turned_off(drawers):
    assert found("cash_register.register.find", {"register_name": "barra"}) == (drawers["bar"].id, "Barra")
    assert found("cash_register.register.find", {"register_name": "COCINA"}) == (drawers["kitchen"].id, "Cocina")
    assert found("cash_register.register.find", {"register_id": str(drawers["bar"].id)}) == (drawers["bar"].id, "Barra")


def test_a_name_several_drawers_hold_or_none_has_is_not_found(drawers):
    for said in ("barr", "Patio"):
        assert refused("cash_register.register.find", {"register_name": said}) == "cash_register.register_not_found", said


# ── Who may read them ─────────────────────────────────────────────────────────────────────────────────────────────────

#: What each read asks for: what the writes it checks before their card ask for, no more — counting, recording cash
#: and closing; opening; changing a drawer.
WRITES_ASK = {
    "cash_register.session.find": (
        "cash_register.add_count",
        "cash_register.add_movement",
        "cash_register.close_session",
    ),
    "cash_register.session.drawer": ("cash_register.add_session",),
    "cash_register.register.find": ("cash_register.manage_settings",),
}


def only(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions), language="es")


def every_permission_of_the_cash_register() -> frozenset[str]:
    return frozenset(apps.get_app_config("cash_register").permissions)


@pytest.mark.parametrize(("read", "permission"), [(read, one) for read, asks in WRITES_ASK.items() for one in asks])
def test_whoever_may_run_one_of_its_writes_finds_with_that_permission_alone(shifts, read, permission):
    """A role of the business that only counts, only records cash, only closes, only opens or only changes the drawers
    gets the card of that write: its read asks for nothing the write does not."""
    assert run(read, READS[read], only(permission)).id is not None


@pytest.mark.parametrize("read", WRITES_ASK)
def test_every_other_permission_of_the_cash_register_finds_nothing(shifts, read):
    """All the cash register's permissions but those of the read's writes, seeing every session among them: refused
    before anything is found."""
    others = every_permission_of_the_cash_register() - set(WRITES_ASK[read])
    assert "cash_register.view_session" in others  # positive control: seeing the sessions is not enough
    with pytest.raises(PermissionDenied):
        run(read, READS[read], only(*others))
