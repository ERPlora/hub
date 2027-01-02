"""How a person is named at the till: the faces of the PIN door and of «Switch user», «Who approves it?» and the card of
the user menu.

erplora.com names an account without a name by its address, and nobody is asked for a name when they accept an
invitation. The business names its team in Staff: a record linked to the person's account (STAFF-F03) gives them the
name the business knows them by, as Square, Toast or Fresha show the team member's name at the till. A name of their
own in «My profile» goes first; without either, the account's, as before.
"""

import ast
import inspect
import json
from collections.abc import Callable
from pathlib import Path

import pytest
from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.context import OperationContext
from live.operations import get as get_operation

from apps.staff.models import Member
from base import business_mail
from base.models import HubUser, Membership
from base.models.approvals import Approval
from base.models.profile import Profile
from base.permissions import VIEW_HOME
from base.queries.people import (
    acting_name,
    actor_account,
    actor_label,
    actor_name,
    by_shown_name,
    face_in,
    face_name,
    team_name,
    team_name_at,
    team_names,
    with_shown_names,
)
from base.schemas.approvals import ApprovalIn, ApproversIn
from base.schemas.people import PersonListIn
from base.schemas.profile import PreferencesIn, ProfileUpdateIn
from base.schemas.sessions import GrantorsIn, SessionMeIn
from base.services import sessions
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.test_access_pin import a_device, door, with_pin
from base.tests.test_app_activation import set_rows

__all__ = ["in_business_a"]

pytestmark = HUB_DB

#: A command of base a manager may approve with their PIN, named for these tests only.
APPROVABLE = "base.access.settings_update"


@pytest.fixture
def ana(make_user):
    """An invited employee: erplora.com named her account by its address."""
    return make_user("saas:1", host=A.key, role=Membership.Role.EMPLOYEE, first_name="ana.qa@example.com", email="ana.qa@example.com")


@pytest.fixture
def olga(make_user):
    return make_user("saas:2", host=A.key, role=Membership.Role.OWNER, first_name="Olga Ruiz", email="olga@example.com")


def staff_record(user, first_name="Ana", last_name="Estilista QA") -> Member:
    return Member.objects.create(first_name=first_name, last_name=last_name, user=sessions.ensure_hub_user(user))


def names_in_order(*users) -> list[str]:
    """How a page of ``users`` names them, in the order it lists them."""
    people = by_shown_name(HubUser.objects.filter(pk__in=[sessions.ensure_hub_user(user).pk for user in users]))
    return [team_name(person) for person in people]


def faces(client) -> list[tuple[str, str]]:
    return [(person["name"], person["initials"]) for person in door(client)["people"]]


def as_person(user) -> OperationContext:
    return OperationContext(scope=A, actor=user, permissions=frozenset({"*"}))


class TestTheGrid:
    def test_an_invited_person_shows_by_the_name_of_their_staff_record_never_their_address(self, client, ana, olga):
        a_device(client)
        with_pin(ana, "4826")
        with_pin(olga, "9071")
        staff_record(ana)

        assert faces(client) == [("Ana Estilista QA", "AE"), ("Olga Ruiz", "OR")]
        assert "example.com" not in json.dumps(door(client))

    def test_a_profile_that_only_kept_the_address_gives_way_to_the_staff_record(self, client, ana):
        # Saving a preference makes the profile with the account's name, which for her is the address.
        a_device(client)
        with_pin(ana, "4826")
        Profile.objects.create(username=ana.username, first_name="ana.qa@example.com")
        staff_record(ana)

        assert faces(client) == [("Ana Estilista QA", "AE")]

    def test_a_name_of_their_own_in_my_profile_goes_before_the_staff_record(self, client, ana):
        a_device(client)
        with_pin(ana, "4826")
        Profile.objects.create(username=ana.username, first_name="Anita", last_name="Gómez")
        staff_record(ana)

        assert faces(client) == [("Anita Gómez", "AG")]

    def test_the_staff_record_names_them_before_the_account_s_name(self, client, olga):
        a_device(client)
        with_pin(olga, "9071")
        staff_record(olga, "Olga", "Propietaria")

        assert faces(client) == [("Olga Propietaria", "OP")]

    def test_without_a_record_of_their_own_they_show_as_before(self, client, ana, olga):
        a_device(client)
        with_pin(ana, "4826")
        staff_record(olga, "Olga", "Propietaria")
        Member.objects.create(first_name="Nobody", last_name="Linked")

        assert faces(client) == [("ana.qa", "A")]

    def test_a_record_far_down_a_long_directory_still_names_them(self, client, ana):
        a_device(client)
        with_pin(ana, "4826")
        Member.objects.bulk_create(Member(first_name="Aaron", last_name=f"Team {number:03}") for number in range(250))
        staff_record(ana, "Zoe", "Estilista")

        assert faces(client) == [("Zoe Estilista", "ZE")]

    def test_with_staff_off_they_show_as_before(self, client, ana):
        a_device(client)
        with_pin(ana, "4826")
        staff_record(ana)
        set_rows()  # every module off

        assert faces(client) == [("ana.qa", "A")]


class TestAPreferenceIsNotAName:
    """Choosing a language or a theme makes the person's profile with the account's name, which for whoever signed up
    without one is what goes before the «@» of their address: that is nobody's own name, whatever their role."""

    @pytest.fixture(params=[role for role in Membership.Role])
    def zeta(self, request, make_user):
        user = make_user("saas:7", host=A.key, role=request.param, first_name="zeta.qa", email="zeta.qa@example.com")
        with_pin(user, "9071")
        get_operation("base.profile.preferences_set")(as_person(user), PreferencesIn(language="es"))
        staff_record(user, "Zeta", "Propietaria")
        return user

    def test_their_face_shows_the_name_of_their_staff_record(self, client, zeta):
        a_device(client)

        assert faces(client) == [("Zeta Propietaria", "ZP")]

    def test_the_menu_and_what_reads_the_team_say_it_too(self, zeta):
        me = get_operation("base.session.me")(as_person(zeta), SessionMeIn())

        assert (me.user.label, team_names(["saas:7"])) == ("Zeta Propietaria", {"saas:7": "Zeta Propietaria"})

    def test_a_name_they_write_in_my_profile_goes_first(self, client, zeta):
        a_device(client)
        get_operation("base.profile.update")(as_person(zeta), ProfileUpdateIn(first_name="Zeta", last_name="Ruiz"))

        assert faces(client) == [("Zeta Ruiz", "ZR")]


class TestWhoApproves:
    def test_the_approver_shows_by_the_name_of_their_staff_record(self, monkeypatch, ana, olga):
        monkeypatch.setattr(apps.get_app_config("base"), "approvals", {APPROVABLE: "Change the PIN pad"}, raising=False)
        olga.first_name = "olga@example.com"
        olga.save()
        with_pin(olga, "9071")
        staff_record(olga, "Olga", "Propietaria")

        approvers = get_operation("base.approval.approvers")(as_person(ana), ApproversIn(operation=APPROVABLE))

        assert [(person.name, person.initials) for person in approvers.people] == [("Olga Propietaria", "OP")]


    def test_the_approval_names_them_as_the_face_that_was_tapped(self, monkeypatch, rf, ana, make_user):
        monkeypatch.setattr(apps.get_app_config("base"), "approvals", {APPROVABLE: "Change the PIN pad"}, raising=False)
        zeta = make_user("saas:7", host=A.key, role=Membership.Role.OWNER, first_name="zeta.qa", email="zeta.qa@example.com")
        with_pin(zeta, "9071")
        staff_record(zeta, "Zeta", "Propietaria")
        staff_record(ana)  # who asks for it is named as their face would be too
        asks = OperationContext(scope=A, actor=ana, permissions=frozenset({VIEW_HOME}), request=rf.post("/"))
        face = get_operation("base.approval.approvers")(asks, ApproversIn(operation=APPROVABLE)).people[0]

        given = ApprovalIn(operation=APPROVABLE, fingerprint="0" * 64, person=face.id, pin="9071")
        answer = get_operation("base.approval.approve")(asks, given)

        approval = Approval.objects.get()
        said = (face.name, answer.approver, approval.approved_by_name)
        assert said == ("Zeta Propietaria",) * 3
        assert approval.requested_by_name == "Ana Estilista QA"


class TestTheUserMenuCard:
    def me(self, user) -> dict:
        return get_operation("base.session.me")(as_person(user), SessionMeIn()).model_dump(mode="json")["user"]

    def test_it_names_an_invited_person_by_their_staff_record(self, ana):
        staff_record(ana)

        assert self.me(ana)["label"] == "Ana Estilista QA"

    def test_without_a_record_it_names_them_as_before(self, ana):
        sessions.ensure_hub_user(ana)

        assert self.me(ana)["label"] == "ana.qa@example.com"


def employees(user, search: str | None = None) -> list:
    return get_operation("base.person.list")(as_person(user), PersonListIn(search=search)).people


class TestThePeopleOfTheBusiness:
    """Employees › Personal (and ``GET /api/people``), «No access» and «Send to» name each person as their face on the
    till does: a person whose only name is their Staff record is called by it, not by what goes before the «@»."""

    def test_employees_names_a_person_by_their_staff_record(self, ana, olga):
        staff_record(ana)

        shown = [(person.name, person.initials) for person in employees(olga)]

        assert shown == [("Olga Ruiz", "OR"), ("Ana Estilista QA", "AE")]
        assert [person.id for person in employees(olga, search="Estilista")] == [ana.username]

    def test_no_access_names_whom_to_ask_by_their_staff_record(self, ana, olga):
        olga.first_name = "olga@example.com"
        olga.save()
        staff_record(olga, "Olga", "Propietaria")

        grantors = get_operation("base.access.grantors")(as_person(ana), GrantorsIn()).grantors

        assert [grantor.name for grantor in grantors] == ["Olga Propietaria"]

    def test_send_to_offers_each_person_by_their_staff_record(self, ana, olga):
        staff_record(ana)

        offered = [recipient.name for recipient in business_mail.recipients(as_person(olga))]

        assert offered == ["Olga Ruiz", "Ana Estilista QA"]

    def test_with_staff_off_they_show_as_before(self, ana, olga):
        staff_record(ana)
        set_rows()  # every module off

        assert [person.name for person in employees(olga)] == ["Olga Ruiz", "ana.qa"]


class TestWhoActed:
    """What a person does is signed with the name a colleague reads on the grid: «My profile», else their Staff record,
    else their account's, else what goes before the «@» of their e-mail; never an address (CUSTOMER-F03,
    APPOINTMENT-F10, TABLE-F10)."""

    def test_their_staff_record_signs_what_they_do(self, ana, olga):
        staff_record(ana)

        assert [actor_name(ana), actor_name(olga)] == ["Ana Estilista QA", "Olga Ruiz"]

    def test_whoever_acts_in_an_operation_is_read_from_staff_once(self, ana):
        staff_record(ana)
        business, ctx = connections[current_alias()], as_person(ana)
        with CaptureQueriesContext(business) as first:
            acting_name(ctx)
        with CaptureQueriesContext(business) as again:
            again_named = acting_name(ctx)
        Member.objects.filter(user__username=ana.username).update(first_name="Anita")

        assert (again_named, len(again.captured_queries)) == ("Ana Estilista QA", 0)
        assert any('"staff_member"' in query["sql"] for query in first.captured_queries)
        # The next operation, with its own context, reads the record as it is then.
        assert acting_name(as_person(ana)) == "Anita Estilista QA"

    def test_the_label_kept_on_a_record_is_their_name_and_the_account_is_their_username(self, ana):
        staff_record(ana)
        ctx = as_person(ana)

        assert (actor_label(ctx), actor_account(ctx)) == ("Ana Estilista QA", ana.username)
        assert (actor_label(ctx, 3), actor_account(ctx, 3)) == ("Ana", ana.username[:3])

    def test_neither_is_longer_than_the_field_the_apps_keep_it_in(self):
        ctx = OperationContext(scope=A, actor="x" * 200)

        assert (actor_label(ctx), actor_account(ctx)) == ("x" * 128, "x" * 128)

    def test_with_nobody_acting_both_are_empty(self):
        ctx = OperationContext(scope=A, actor=None)

        assert (actor_label(ctx), actor_account(ctx)) == ("", "")

    def test_a_name_of_their_own_in_my_profile_signs_what_they_do(self, ana, olga):
        Profile.objects.create(username=ana.username, first_name="QA", last_name="Empleado")
        Profile.objects.create(username=olga.username, first_name="Olguita")

        assert [actor_name(ana), actor_name(olga)] == ["QA Empleado", "Olguita"]

    def test_without_one_their_account_s_name_signs(self, olga):
        assert actor_name(olga) == "Olga Ruiz"

    def test_with_no_name_anywhere_what_goes_before_the_at_signs(self, ana, make_user):
        email_only = make_user("saas:3", email="luis.qa@example.com")

        assert [actor_name(ana), actor_name(email_only)] == ["ana.qa", "luis.qa"]

    def test_a_profile_that_only_kept_the_address_never_shows_it(self, ana):
        Profile.objects.create(username=ana.username, first_name="ana.qa@example.com")

        assert actor_name(ana) == "ana.qa"

    def test_whoever_is_not_a_person_is_kept_as_it_comes(self):
        assert [actor_name(None), actor_name("system"), actor_name("API · Zapier")] == ["", "system", "API · Zapier"]

    def test_they_sign_with_the_name_their_face_shows(self, ana, olga, make_user):
        Profile.objects.create(username=ana.username, first_name="QA", last_name="Empleado")
        people = [ana, olga, make_user("saas:3", email="luis.qa@example.com"), make_user("saas:4")]

        assert [actor_name(person) for person in people] == [face_name(person) for person in people]


class TestTheirPersonInThisBusiness:
    """What the apps hang from a person (``base.HubUser``: the account of a staff record, who wrote a task, the agent
    of a conversation) names them as their face on the till does: «My profile», else their account's name, else what
    goes before the «@» of their e-mail (STAFF-F03)."""

    def test_a_name_of_their_own_in_my_profile_names_them(self, ana):
        person = sessions.ensure_hub_user(ana)
        Profile.objects.create(username=ana.username, first_name="QA", last_name="Empleado")

        assert team_name(person) == "QA Empleado"

    def test_without_one_their_account_s_name_and_never_an_address(self, ana, olga):
        people = [sessions.ensure_hub_user(person) for person in (olga, ana)]

        assert [team_name(person) for person in people] == ["Olga Ruiz", "ana.qa"]

    def test_with_nothing_else_their_login_and_nobody_is_no_name(self):
        assert [team_name(HubUser(username="demo:x")), team_name(None)] == ["demo:x", ""]

    def test_they_are_named_as_their_face_on_the_till_names_them(self, ana, olga, make_user):
        Profile.objects.create(username=ana.username, first_name="QA", last_name="Empleado")
        people = [ana, olga, make_user("saas:3", email="luis.qa@example.com"), make_user("saas:4")]

        assert [team_name(sessions.ensure_hub_user(person)) for person in people] == [
            face_name(person) for person in people
        ]

    def test_by_their_usernames_they_are_named_as_their_faces_on_the_till_name_them(self, ana, olga, make_user):
        luis = make_user("saas:3", email="luis.qa@example.com", first_name="luis.qa@example.com")
        for person in (ana, olga, luis):
            sessions.ensure_hub_user(person)
        staff_record(ana)
        Profile.objects.create(username=olga.username, first_name="Olga", last_name="Jefa")

        assert team_names(["saas:1", "saas:2", "saas:3", "saas:9"]) == {
            "saas:1": "Ana Estilista QA",
            "saas:2": "Olga Jefa",
            "saas:3": "luis.qa",
        }

    def test_their_staff_record_names_them_however_they_were_read(self, ana, olga):
        record = staff_record(ana)
        read = HubUser.objects.get(username=ana.username)
        [shown] = by_shown_name(HubUser.objects.filter(username=ana.username))
        [row] = with_shown_names(Member.objects.filter(pk=record.pk), "user")

        assert [team_name(read), team_name(shown), team_name_at(record, "user"), team_name_at(row, "user")] == [
            "Ana Estilista QA"
        ] * 4
        assert team_name(read) == face_in(A, ana)

    def test_they_are_sorted_by_the_name_they_show(self, ana, olga):
        staff_record(ana, "Zoe", "Estilista")

        assert names_in_order(ana, olga) == ["Olga Ruiz", "Zoe Estilista"]

    def test_a_profile_made_by_choosing_a_language_does_not_sort_them_by_their_address(self, ana, olga):
        get_operation("base.profile.preferences_set")(as_person(ana), PreferencesIn(language="es"))
        staff_record(ana, "Zoe", "Estilista")

        assert names_in_order(ana, olga) == ["Olga Ruiz", "Zoe Estilista"]

    def test_with_staff_off_a_page_of_them_shows_as_before(self, ana):
        staff_record(ana)
        set_rows()  # every module off

        assert [team_name(person) for person in by_shown_name(HubUser.objects.all())] == ["ana.qa"]

    def test_a_page_of_them_is_named_by_its_own_query(self, ana, olga, django_assert_num_queries):
        Profile.objects.create(username=olga.username, first_name="Olga", last_name="Jefa")
        staff_record(ana)
        found = [sessions.ensure_hub_user(person).pk for person in (ana, olga)]
        rows = by_shown_name(HubUser.objects.filter(pk__in=found))

        with django_assert_num_queries(1, connection=connections[current_alias()]):
            assert [team_name(row) for row in rows] == ["Ana Estilista QA", "Olga Jefa"]


#: The hub's own code: its apps and its platform.
HUB = Path(__file__).resolve().parents[2]
#: The one place that names a person of the team from their account.
THE_PIECE = HUB / "base" / "queries" / "people.py"
#: What an account says to be named by.
ACCOUNT_NAME = frozenset({"name", "first_name", "last_name", "get_full_name", "display_name"})
#: What an account falls back on without a name: its address or its login.
ACCOUNT_KEYS = frozenset({"email", "username", "get_username"})
#: Who may still be named from their account, and why: nobody of the business's team.
NOT_THE_TEAM = {
    "base/models/support_access.py": "a visit of ERPlora's support, as erplora.com named its agent",
    "base/queries/support_access.py": "a visit of ERPlora's support, as erplora.com named its agent",
}


def _fields(node: ast.expr) -> set[str]:
    """The attributes ``node`` reads down its chain, called or not and however it is tidied afterwards
    (``person.name``, ``user.get_full_name()``, ``task.created_by.name.strip()``); none for anything else."""
    found = set()
    while isinstance(node, ast.Call | ast.Attribute):
        if isinstance(node, ast.Attribute):
            found.add(node.attr)
        node = node.func if isinstance(node, ast.Call) else node.value
    return found


def names_from_the_account(source: str) -> list[int]:
    """The lines of ``source`` that make a name from the account itself: ``get_full_name() or …`` and ``… if … else``
    skip «My profile», and ``name or email`` (or ``username``) shows the address or the login of whoever has one."""
    found = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.BoolOp) and isinstance(node.op, ast.Or):
            fields = set().union(*(_fields(value) for value in node.values))
        elif isinstance(node, ast.IfExp):
            fields = _fields(node.body) | _fields(node.orelse)
        else:
            continue
        if "get_full_name" in fields or (fields & ACCOUNT_NAME and fields & ACCOUNT_KEYS):
            found.append(node.lineno)
    return found


def test_the_check_finds_a_name_made_from_the_account():
    made_here = [
        "who = person.name or person.username",
        "who = user.get_full_name() or user.get_username()",
        "who = user.get_full_name() if user.first_name else user.email",
        "who = self.name or self.email or self.username",
        "who = person.name.strip() or person.username",
        "who = task.created_by.name.strip() if task.created_by.name else task.created_by.email.lower()",
    ]
    kept = ["subject = data.name or str(UNTITLED)", "address = user.email or ''", "who = actor_name(user)"]

    assert [names_from_the_account(line) for line in made_here] == [[1]] * len(made_here)
    assert [names_from_the_account(line) for line in kept] == [[]] * len(kept)


def test_only_the_common_piece_names_a_person_of_the_team_from_their_account():
    """An app names a person of its team with ``base.queries.people`` (``actor_name``, ``team_name``): its own
    ``get_full_name() or …`` or ``name or email`` calls an invited colleague by their address, or by what goes before
    its «@», while the rest of the Hub calls them by their «My profile» name."""
    found = [
        f"{relative}:{number}"
        for folder in ("apps", "base")
        for path in sorted((HUB / folder).rglob("*.py"))
        if path != THE_PIECE and not {"tests", "migrations"} & set(path.parts)
        if (relative := str(path.relative_to(HUB))) not in NOT_THE_TEAM
        for number in names_from_the_account(path.read_text())
    ]

    assert found == []
    assert all((HUB / path).is_file() and names_from_the_account((HUB / path).read_text()) for path in NOT_THE_TEAM)



#: What names a person from their «My profile» and their account alone: the Staff record is the caller's to bring, so
#: outside the piece a person is named through what reads it by itself (``actor_name``, ``face_in``, ``faces_of``,
#: ``people_of``, ``team_name``, ``person_label``).
WITHOUT_THE_RECORD = frozenset({"face_name", "preferred_name"})


def outside_the_piece(check: Callable[[str], list[int]]) -> list[str]:
    """``path:line`` of what ``check`` finds in the hub's own code (its apps and its platform) but the piece."""
    return [
        f"{path.relative_to(HUB)}:{number}"
        for folder in ("apps", "base")
        for path in sorted((HUB / folder).rglob("*.py"))
        if path != THE_PIECE and not {"tests", "migrations"} & set(path.parts)
        for number in check(path.read_text())
    ]


def _called(node: ast.Call) -> str:
    """The name ``node`` calls, bare or through a module (``face_name(…)``, ``queries.people.face_name(…)``)."""
    return node.func.id if isinstance(node.func, ast.Name) else getattr(node.func, "attr", "")


def calls_without_the_record(source: str) -> list[int]:
    """The lines of ``source`` that import or call a function of ``WITHOUT_THE_RECORD``: an import counts by itself,
    since under another name (``import face_name as shown``) its calls no longer say what they call."""
    return [
        node.lineno
        for node in ast.walk(ast.parse(source))
        if (isinstance(node, ast.ImportFrom) and any(alias.name in WITHOUT_THE_RECORD for alias in node.names))
        or (isinstance(node, ast.Call) and _called(node) in WITHOUT_THE_RECORD)
    ]


def test_the_check_finds_a_name_that_skips_the_staff_record():
    skipping = [
        "who = face_name(user)",
        "who = queries.people.face_name(ctx.actor)[:150]",
        "who = preferred_name(a, b)",
        "from base.queries.people import face_name as shown",
        "from base.queries.people import actor_name, preferred_name",
    ]
    kept = [
        "who = actor_name(user)",
        "who = queries.people.face_in(ctx.scope, user)",
        "who = faces_of(scope, people)",
        "from base.queries.people import actor_names, face_in as face",
    ]

    assert [calls_without_the_record(line) for line in skipping] == [[1]] * len(skipping)
    assert [calls_without_the_record(line) for line in kept] == [[]] * len(kept)
    assert calls_without_the_record("from base.queries.people import face_name as shown\nwho = shown(user)") == [1]


def signs_on_every_call(source: str) -> list[int]:
    """The lines of ``source`` that name whoever acts in an operation with ``actor_name(<ctx>.actor)``, which reads
    Staff on every call: an operation that signs many rows names them once with ``acting_name(ctx)``."""
    return [
        node.lineno
        for node in ast.walk(ast.parse(source))
        if isinstance(node, ast.Call)
        and _called(node) == "actor_name"
        and node.args
        and isinstance(node.args[0], ast.Attribute)
        and node.args[0].attr == "actor"
    ]


def test_the_check_finds_whoever_acts_named_on_every_call():
    per_call = ["who = actor_name(ctx.actor)[:128]", "who = queries.people.actor_name(self.ctx.actor)"]
    kept = ["who = acting_name(ctx)", "who = actor_name(user)", "names = actor_names(users)"]

    assert [signs_on_every_call(line) for line in per_call] == [[1]] * len(per_call)
    assert [signs_on_every_call(line) for line in kept] == [[]] * len(kept)


def test_outside_the_piece_whoever_acts_is_named_once_per_operation():
    """Creating ten services, booking a year of weekly appointments or cancelling the unconfirmed reservations signs
    every row: whoever acts is read from Staff once for the whole operation, not once a row."""
    assert outside_the_piece(signs_on_every_call) == []


def test_outside_the_piece_nobody_names_a_person_without_their_staff_record():
    """A person whose only name is their Staff record (an invited account erplora.com named by its address) is called
    by it on every screen: a ``face_name(user)`` of its own would sign them with what goes before the «@»."""
    assert outside_the_piece(calls_without_the_record) == []


#: What names a person of the team when it is read off their account as it is.
OF_THE_ACCOUNT = frozenset({"name", "first_name", "last_name", "email", "get_full_name"})


def fields_to_a_person() -> frozenset[str]:
    """How the hub's models call the person they point to (``created_by``, ``saved_by``, ``author``…)."""
    people = (HubUser, get_user_model())
    return frozenset(
        field.name for model in apps.get_models() for field in model._meta.concrete_fields if field.related_model in people
    )


def reads_the_account_of(source: str, fields: frozenset[str]) -> list[int]:
    """The lines of ``source`` that take a name from the account of the person at one of ``fields``: the attribute
    (``report.saved_by.name``) or the column of a query (``"saved_by__name"``). What an admin page searches in
    (``search_fields``) finds a person and names nobody."""
    columns = {f"{field}__{said}" for field in fields for said in OF_THE_ACCOUNT}
    tree = ast.parse(source)
    searched = {
        column
        for node in ast.walk(tree)
        if isinstance(node, ast.Assign) and any(getattr(target, "id", "") == "search_fields" for target in node.targets)
        for column in ast.walk(node.value)
    }
    found = []
    for node in ast.walk(tree):
        if node in searched:
            continue
        attribute = isinstance(node, ast.Attribute) and node.attr in OF_THE_ACCOUNT and isinstance(node.value, ast.Attribute)
        if attribute and node.value.attr in fields:
            found.append(node.lineno)
        elif isinstance(node, ast.Constant) and isinstance(node.value, str) and node.value.lstrip("-") in columns:
            found.append(node.lineno)
    return found


def test_the_check_finds_a_name_read_off_the_account_of_whoever_a_row_points_to():
    fields = fields_to_a_person()
    assert {"created_by", "saved_by", "author", "assigned_to", "approved_by", "connected_by", "sent_by"} <= fields
    taken = ["who = report.saved_by.name", 'rows.values("author__name")', 'rows.order_by("-saved_by__email")']
    kept = ["who = team_name(report.saved_by)", "who = customer.name", 'rows.values("customer__name")', 'search_fields = ("user__email",)']

    assert [reads_the_account_of(line, fields) for line in taken] == [[1]] * len(taken)
    assert [reads_the_account_of(line, fields) for line in kept] == [[]] * len(kept)


def test_outside_the_piece_nobody_reads_a_name_off_the_account_of_whoever_a_row_points_to():
    """``report.saved_by.name`` says what erplora.com calls the account, which without a name is what goes before the
    «@» of its address: a row's person is named with ``team_name_at``."""
    fields = fields_to_a_person()
    assert outside_the_piece(lambda source: reads_the_account_of(source, fields)) == []


def test_naming_a_person_of_the_team_never_leaves_their_staff_record_to_the_caller():
    """What the apps name a person with takes the person alone: there is no name for a caller to forget."""
    assert [list(inspect.signature(named).parameters) for named in (team_name, team_name_at)] == [
        ["person"],
        ["row", "field"],
    ]
