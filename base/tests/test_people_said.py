"""A person or a role of the business said in words, found as the writes on them find it (BASE-F78, BASE-F137, BASE-F128
to BASE-F130): by their id or key, else by their name as a person says it; words that fit several are refused naming
them, and words that fit none are refused, so the assistant asks which one. The reads the assistant's card checks them
with ask for what their writes ask for, no more."""

import pytest
from django.apps import apps
from django.utils import translation
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get

from base import queries
from base.models import Membership
from base.models.access import Credential
from base.permissions import ADMINISTER_HUB, MANAGE_ROLES, VIEW_HOME
from base.roles import ON
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.roles import a_role, held_by

__all__ = ["in_business_a"]

pytestmark = HUB_DB


@pytest.fixture
def team(make_user):
    olga = make_user("saas:1", host=A.key, role=Membership.Role.OWNER, first_name="Olga", last_name="Ruiz")
    for username, first, last in (("saas:6", "Luis", "Gómez"), ("saas:7", "Ana", "García"), ("saas:8", "Ana", "Pérez")):
        make_user(username, host=A.key, role=Membership.Role.EMPLOYEE, first_name=first, last_name=last)
    return olga


@pytest.fixture
def roles(make_user):
    cashier = a_role("Cajero", sale__view_sale=ON)
    held_by(make_user("saas:9", host=A.key, role=Membership.Role.EMPLOYEE), cashier)
    a_role("Cajero de tarde")
    return cashier


def asking(*permissions: str, language: str = "es", actor="tester") -> OperationContext:
    return OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language=language)


def run(name: str, ctx: OperationContext, **data):
    op = get(name)
    return op(ctx, op.input.model_validate(data)).model_dump(mode="json")


def all_of_base_but(permission: str) -> OperationContext:
    """Whoever has every permission of the business but ``permission``."""
    return asking(*(granted for granted in apps.get_app_config("base").permissions if granted != permission))


def refusal(name: str, ctx: OperationContext, **data) -> tuple[type, str]:
    with pytest.raises((Conflict, NotFound, PermissionDenied)) as refused:
        run(name, ctx, **data)
    return type(refused.value), refused.value.code


# ── A person ─────────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("said", ["saas:6", "luis", "Luis Gómez", "LUIS GOMEZ"])
def test_a_person_is_found_by_their_id_or_by_their_name(team, said):
    assert queries.people.person_of(asking(), said)["id"] == "saas:6"


def test_words_that_fit_several_people_are_refused_naming_them(team):
    with translation.override("es"), pytest.raises(Conflict) as refused:
        queries.people.person_of(asking(), "ana")

    assert refused.value.code == "base.person_ambiguous"
    assert str(refused.value) == "«ana» coincide con varias personas: Ana García, Ana Pérez. Di cuál."


@pytest.mark.parametrize("said", ["marta", "saas:99"])
def test_words_that_fit_nobody_of_the_business_are_refused(team, said):
    with pytest.raises(NotFound) as refused:
        queries.people.person_of(asking(), said)

    assert refused.value.code == "base.person_not_found"


def test_a_persons_page_is_read_by_their_name_too(team):
    """The read the card of a PIN or a badge taken away checks the person with: whoever administers the business."""
    ctx = asking(ADMINISTER_HUB)

    assert run("base.person.detail", ctx, person="luis")["name"] == "Luis Gómez"
    assert refusal("base.person.detail", ctx, person="ana") == (Conflict, "base.person_ambiguous")
    assert refusal("base.person.detail", ctx, person="marta") == (NotFound, "base.person_not_found")


def test_a_badge_goes_to_the_person_said_by_their_name(team):
    """The way in of the person found changes, never a person whose id would be the words."""
    run("base.person.badge_set", asking(ADMINISTER_HUB, actor=team), person="luis gomez", badge="CARD-0006")

    assert list(Credential.objects.exclude(badge_digest="").values_list("username", flat=True)) == ["saas:6"]


def test_the_person_a_role_is_given_to_is_found_for_whoever_manages_roles(team):
    ctx = asking(VIEW_HOME, MANAGE_ROLES)

    assert run("base.role.person", ctx, person="luis") == {"id": "saas:6", "name": "Luis Gómez"}
    assert run("base.role.person", ctx, person="saas:7") == {"id": "saas:7", "name": "Ana García"}
    assert refusal("base.role.person", ctx, person="ana") == (Conflict, "base.person_ambiguous")
    assert refusal("base.role.person", ctx, person="marta") == (NotFound, "base.person_not_found")


def test_nobody_who_does_not_manage_roles_hears_who_the_words_name(team):
    """Whoever runs the business and may not give roles is refused before anybody is looked for."""
    assert refusal("base.role.person", all_of_base_but(MANAGE_ROLES), person="luis") == (
        PermissionDenied,
        "permission_denied",
    )


# ── A role ───────────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("said", ["cajero", "CAJERO"])
def test_a_role_of_the_business_is_found_by_its_name(roles, said):
    found = run("base.role.find", asking(VIEW_HOME, MANAGE_ROLES), role=said)

    assert (found["key"], found["label"], found["members"]) == (str(roles.pk), "Cajero", 1)


@pytest.mark.parametrize("language, said", [("es", "empleado"), ("en", "Employee"), ("es", "hub_employee")])
def test_a_basic_role_is_found_by_its_key_or_by_its_name_in_the_readers_language(roles, language, said):
    found = run("base.role.find", asking(VIEW_HOME, MANAGE_ROLES, language=language), role=said)

    assert found["key"] == "hub_employee"


@pytest.mark.parametrize("written", [str, lambda key: str(key).upper()])
def test_a_role_of_the_business_is_found_by_its_id_however_it_is_written(roles, written):
    assert run("base.role.find", asking(VIEW_HOME, MANAGE_ROLES), role=written(roles.pk))["label"] == "Cajero"


def test_words_that_fit_several_roles_are_refused_naming_them(roles):
    with translation.override("es"), pytest.raises(Conflict) as refused:
        run("base.role.find", asking(VIEW_HOME, MANAGE_ROLES), role="caj")

    assert refused.value.code == "base.role_ambiguous"
    assert str(refused.value) == "«caj» coincide con varios roles: Cajero, Cajero de tarde. Di cuál."


@pytest.mark.parametrize("said", ["camarero", "01938000-0000-7000-8000-000000000000"])
def test_words_that_fit_no_role_are_refused(roles, said):
    assert refusal("base.role.find", asking(VIEW_HOME, MANAGE_ROLES), role=said) == (NotFound, "base.role_not_found")


def test_nobody_who_does_not_manage_roles_hears_which_role_the_words_name(roles):
    assert refusal("base.role.find", all_of_base_but(MANAGE_ROLES), role="cajero") == (
        PermissionDenied,
        "permission_denied",
    )
