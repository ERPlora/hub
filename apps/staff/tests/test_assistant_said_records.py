"""A write of Staff that takes a person or a role by the words a person said shows on its card the one it found, never
only those words: «deactivate luis» says «Staff member: Luis Gómez». The card reads each one as the write will find it,
and the write checks it with that same read before any card: words several people fit, or none, draw no card and the
model asks which one; and the yes holds only for what the card showed (hub#3364, STAFF-F01, STAFF-F02, STAFF-F05,
STAFF-F06, STAFF-F13, STAFF-F17, BASE-F97)."""

import pytest
from live.operations import get, registry

from apps.staff.models import Member
from apps.staff.schemas.fields import A_MEMBER_OF_SAID, A_MEMBER_SAID, A_NEW_ROLE_SAID, A_ROLE_SAID
from base import assistant
from base.tests.test_assistant_yes_for_its_card import (
    no_card_but_the_model_hears,
    turn_as,
    unless_by_id,
    unless_marked,
    yes_to_its_card,
)
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, ctx_for, make_member, make_role

pytestmark = HUB_DB

WEEK = [{"weekday": 0, "start_time": "09:00", "end_time": "17:00"}]
A_DAY_OFF = {"start_date": "2026-11-02", "end_date": "2026-11-02"}
NEWCOMER = {"first_name": "Pablo", "last_name": "Gil"}


@pytest.fixture
def team():
    """Two roles («Stylist», «Manager») and three people («Ana López», «Ana Ruiz», «Luis Gómez»)."""
    roles = {name: make_role(name) for name in ("Stylist", "Manager")}
    for first, last in (("Ana", "López"), ("Ana", "Ruiz"), ("Luis", "Gómez")):
        make_member(first, last)
    return roles


#: Each write with what a person says of its records, and what its card says of each: the one it finds.
FOUND = [
    ("staff.member.update", {"member": "luis", "role": "stylist"}, {"member": "Luis Gómez", "role": "Stylist"}),
    ("staff.member.deactivate", {"member": "luis"}, {"member": "Luis Gómez"}),
    ("staff.member.terminate", {"member": "luis"}, {"member": "Luis Gómez"}),
    ("staff.member.create", {**NEWCOMER, "role": "stylist"}, {"role": "Stylist"}),
    ("staff.schedule.create", {"member": "luis", "days": WEEK}, {"member": "Luis Gómez"}),
    ("staff.time_off.create", {"member": "luis", **A_DAY_OFF}, {"member": "Luis Gómez"}),
]

#: What a person says that two people fit («Ana»: Ana López and Ana Ruiz), and the refusal the model hears instead.
SEVERAL = [
    ("staff.member.update", {"member": "ana", "phone": "600111222"}),
    ("staff.member.deactivate", {"member": "ana"}),
    ("staff.member.terminate", {"member": "ana"}),
    ("staff.schedule.create", {"member": "ana", "days": WEEK}),
    ("staff.time_off.create", {"member": "ana", **A_DAY_OFF}),
]

#: What a person says that nobody or no role fits, and the refusal the model hears.
NONE = [
    ("staff.member.update", {"member": "marta", "phone": "600111222"}, "not_found"),
    ("staff.member.update", {"member": "luis", "role": "plumber"}, "invalid_payload"),
    ("staff.member.deactivate", {"member": "marta"}, "not_found"),
    ("staff.member.terminate", {"member": "marta"}, "not_found"),
    ("staff.member.create", {**NEWCOMER, "role": "plumber"}, "invalid_payload"),
    ("staff.schedule.create", {"member": "marta", "days": WEEK}, "not_found"),
    ("staff.time_off.create", {"member": "marta", **A_DAY_OFF}, "not_found"),
]


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.mark.usefixtures("team")
@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize(("write", "arguments", "expected"), FOUND, ids=[write for write, _, _ in FOUND])
def test_what_is_said_by_words_is_shown_as_what_the_write_finds(write, arguments, expected, language):
    said = card_of(write, arguments, language)
    assert {name: said.get(name) for name in expected} == expected


@pytest.mark.usefixtures("team")
@pytest.mark.parametrize(("write", "arguments"), SEVERAL, ids=[write for write, _ in SEVERAL])
def test_words_several_people_fit_draw_no_card_and_the_model_hears_who_they_are(write, arguments):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, "staff.ambiguous_member")
    assert "Ana López" in str(plan) and "Ana Ruiz" in str(plan)


@pytest.mark.usefixtures("team")
@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_nobody_fits_draw_no_card(write, arguments, code):
    no_card_but_the_model_hears(turn_as(ctx_for(language="es"), call(write, arguments)), code)


def test_a_change_of_role_said_by_its_name_beside_an_id_shows_the_role_the_change_gives(team):
    """A change of a record takes the role said by its name over the one sent by its id: its card shows that one, once."""
    member = make_member("Bea", "Soto")
    arguments = {"id": str(member.id), "role_id": str(team["Manager"].id), "role": "stylist"}
    said = card_of("staff.member.update", arguments, "en")
    assert (said.get("role"), "role_id" in said) == ("Stylist", False)
    plan = turn_as(ctx_for(language="en"), call("staff.member.update", arguments))
    assert plan["confirm"]["operation"] == "staff.member.update"


def test_a_role_sent_by_its_id_shows_that_role_and_nothing_said_draws_the_card_as_before(team):
    """Positive controls: a new member with no role and a change by ids alone draw their cards, which name the role by
    its id."""
    member = make_member("Bea", "Soto")
    by_id = {"id": str(member.id), "role_id": str(team["Manager"].id)}
    assert card_of("staff.member.update", by_id, "en").get("role_id") == "Manager"
    for write, arguments in (("staff.member.update", by_id), ("staff.member.create", NEWCOMER)):
        assert turn_as(ctx_for(language="en"), call(write, arguments))["confirm"]["operation"] == write


def test_the_yes_deactivates_nobody_when_another_person_fits_the_words_better_before_it(team):
    """«Luis G» showed «Luis Gómez»; before the yes somebody adds «Luis G» (a whole name wins over one that holds it):
    the yes deactivates neither, and the card it shows now names the new one."""
    done = yes_to_its_card(
        ctx_for(language="es"),
        "staff.member.deactivate",
        {"member": "Luis G"},
        meanwhile=lambda: make_member("Luis", "G"),
    )
    assert done["executed"] == []
    assert set(Member.objects.filter(first_name="Luis").values_list("status", flat=True)) == {Member.Status.ACTIVE}


#: Each write, the permission it asks for, and what a person says of its person and role.
OWN_PERMISSION = [
    ("staff.change_member", "staff.member.update", {"member": "luis", "role": "stylist"}),
    ("staff.delete_member", "staff.member.deactivate", {"member": "luis"}),
    ("staff.delete_member", "staff.member.terminate", {"member": "luis"}),
    ("staff.manage_settings", "staff.schedule.create", {"member": "luis", "days": WEEK}),
    ("staff.manage_time_off", "staff.time_off.create", {"member": "luis", **A_DAY_OFF}),
]


@pytest.mark.usefixtures("team")
@pytest.mark.parametrize(("permission", "write", "arguments"), OWN_PERMISSION, ids=[w for _, w, _ in OWN_PERMISSION])
def test_a_role_that_may_run_the_write_without_seeing_the_team_gets_the_card_naming_whom_it_found(
    permission, write, arguments
):
    """A role of the business's own may run the write without seeing the team: the checks ask for what the write asks,
    so its card still comes, naming the person (and the role) it found."""
    person = ctx_for(permissions={"base.view_home", permission}, actor="asker", language="en")
    plan = turn_as(person, call(write, arguments))
    assert plan["confirm"]["operation"] == write
    shown = {field["name"]: field["value"] for field in plan["confirm"]["fields"]}
    assert shown["member"] == "Luis Gómez"
    assert shown.get("role", "Stylist") == "Stylist"


# ── What was said beside the id a write takes its record by instead (hub#1250) ─────────────────────────────────────────
# A write takes a person by their id when it comes and a new record's role by its id (``resolve_member``, ``role_for``):
# the card neither reads nor shows the words said beside it. A change of a record takes the role said by its name over
# the one sent by its id: there the id goes unread.

#: Beside which data each write of Staff takes its person or its role by them and not by the words said beside them.
UNLESS = {
    ("staff.member.update", "member"): {"id"},
    ("staff.member.deactivate", "member"): {"id"},
    ("staff.member.terminate", "member"): {"id"},
    ("staff.schedule.create", "member"): {"member_id"},
    ("staff.time_off.create", "member"): {"member_id"},
    ("staff.member.create", "role"): {"role_id"},
    ("staff.member.update", "role"): set(),
}


def staff_writes():
    return [op for name, op in registry.items() if name.startswith("staff.") and op.kind == "command"]


def test_what_was_said_is_left_unread_beside_the_id_its_write_takes_the_record_by_instead():
    marks = (A_MEMBER_SAID, A_MEMBER_OF_SAID, A_ROLE_SAID, A_NEW_ROLE_SAID)
    assert {key: value for mark in marks for key, value in unless_marked(staff_writes(), mark).items()} == UNLESS
    assert {key: value for key, value in unless_by_id(staff_writes()).items() if value} == {
        ("staff.member.update", "role_id"): {"role"}
    }
