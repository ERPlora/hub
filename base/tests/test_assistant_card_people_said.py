"""The assistant's cards of the writes on a person's way in and on the roles of a business, when the person or the role
is said in words (BASE-F78, BASE-F137, BASE-F128 to BASE-F130, BASE-F97): «quítale el PIN a Luis» shows «Persona: Luis
Gómez», the one the write will find, never only the words. Words that fit several, or none, draw no card and the model
hears it and asks which one; the yes acts only on what the card showed. Whoever may do the write sees the card, and
whoever may not is never told who or which role the words name."""

import pytest
from live.context import OperationContext

from base.models import HubUser, Membership
from base.models.access import Credential
from base.models.roles import BusinessRole
from base.permissions import access_for
from base.roles import ON
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.roles import a_role, held_by
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

__all__ = ["in_business_a"]

pytestmark = HUB_DB


@pytest.fixture
def olga(make_user):
    """The owner, with Luis, two Anas, the role «Cajero» Luis may be given and the role «Cajero de tarde» nobody has."""
    owner = make_user("saas:1", host=A.key, role=Membership.Role.OWNER, first_name="Olga", last_name="Ruiz")
    for username, first, last in (("saas:6", "Luis", "Gómez"), ("saas:7", "Ana", "García"), ("saas:8", "Ana", "Pérez")):
        make_user(username, host=A.key, role=Membership.Role.EMPLOYEE, first_name=first, last_name=last)
    Credential.objects.create(username="saas:6", pin_hash="kept", badge_digest="kept")
    a_role("Cajero", sale__view_sale=ON)
    a_role("Cajero de tarde")
    return owner


def asking(user, language: str = "es") -> OperationContext:
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language=language)


def with_a_role_that_only(make_user, *permissions: str) -> OperationContext:
    """A manager whose role of the business gives them ``permissions`` alone, besides opening the business."""
    manager = make_user("saas:5", host=A.key, role=Membership.Role.MANAGER, first_name="Mara")
    states = {permission.replace(".", "__"): ON for permission in ("base.view_home", *permissions)}
    held_by(manager, a_role("Solo eso", **states))
    return asking(manager)


def card_of(person: OperationContext, write: str, arguments: dict) -> list[tuple]:
    plan = turn_as(person, call(write, arguments))
    assert plan["confirm"] is not None, plan["executed"] or plan["append"]
    return [(field["label"], field["value"]) for field in plan["confirm"]["fields"]]


#: Each write with a person or a role said in words, and what its card says of them: the one it finds, in full.
FOUND = [
    ("base.person.pin_remove", {"person": "luis"}, [("Persona", "Luis Gómez")]),
    ("base.person.badge_remove", {"person": "luis"}, [("Persona", "Luis Gómez")]),
    ("base.role.update", {"role": "cajero", "name": "Caja"}, [("Rol", "Cajero"), ("Nombre", "Caja")]),
    ("base.role.delete", {"role": "de tarde"}, [("Rol", "Cajero de tarde")]),
    ("base.role.assign", {"person": "luis", "role": "cajero"}, [("Persona", "Luis Gómez"), ("Rol", "Cajero")]),
]

#: What a person says that several people or roles fit (two Anas, «caj»), or none, and the refusal the model hears.
NOT_ONE = [
    ("base.person.pin_remove", {"person": "ana"}, "base.person_ambiguous"),
    ("base.person.badge_remove", {"person": "ana"}, "base.person_ambiguous"),
    ("base.role.update", {"role": "caj", "name": "Caja"}, "base.role_ambiguous"),
    ("base.role.delete", {"role": "caj"}, "base.role_ambiguous"),
    ("base.role.assign", {"person": "ana", "role": "cajero"}, "base.person_ambiguous"),
    ("base.role.assign", {"person": "luis", "role": "caj"}, "base.role_ambiguous"),
    ("base.person.pin_remove", {"person": "marta"}, "base.person_not_found"),
    ("base.person.badge_remove", {"person": "marta"}, "base.person_not_found"),
    ("base.role.update", {"role": "camarero", "name": "Caja"}, "base.role_not_found"),
    ("base.role.delete", {"role": "camarero"}, "base.role_not_found"),
    ("base.role.assign", {"person": "marta", "role": "cajero"}, "base.person_not_found"),
    ("base.role.assign", {"person": "luis", "role": "camarero"}, "base.role_not_found"),
]


@pytest.mark.parametrize("write, arguments, shown", FOUND)
def test_what_is_said_in_words_is_shown_as_what_the_write_finds(olga, write, arguments, shown):
    assert card_of(asking(olga), write, arguments) == shown


@pytest.mark.parametrize("write, arguments, code", NOT_ONE)
def test_words_that_fit_several_or_none_draw_no_card_and_the_model_hears_it(olga, write, arguments, code):
    no_card_but_the_model_hears(turn_as(asking(olga), call(write, arguments)), code)


def test_the_yes_takes_the_pin_and_the_badge_of_the_person_its_cards_showed(olga):
    for write in ("base.person.pin_remove", "base.person.badge_remove"):
        done = yes_to_its_card(asking(olga), write, {"person": "luis"})
        assert [row["outcome"] for row in done["executed"]] == ["ok"]

    assert Credential.objects.filter(username="saas:6", pin_hash="", badge_digest="").exists()


def test_the_yes_gives_the_role_its_card_showed_to_the_person_it_showed(olga):
    done = yes_to_its_card(asking(olga), "base.role.assign", {"person": "luis", "role": "cajero"})

    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert HubUser.objects.get(username="saas:6").business_role.name == "Cajero"


def test_the_yes_changes_the_role_its_card_showed(olga):
    done = yes_to_its_card(asking(olga), "base.role.update", {"role": "cajero", "name": "Caja"})

    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert sorted(BusinessRole.objects.values_list("name", flat=True)) == ["Caja", "Cajero de tarde"]


def test_the_yes_deletes_nothing_when_another_role_fits_the_words_better_before_it(olga):
    """«tarde» showed «Cajero de tarde»; before the yes somebody makes a role called «Tarde» (the whole name wins over
    one that holds it): the yes deletes neither, and the card it shows now names the new one."""
    done = yes_to_its_card(
        asking(olga), "base.role.delete", {"role": "tarde"}, meanwhile=lambda: a_role("Tarde")
    )

    assert done["executed"] == []
    assert [(field["label"], field["value"]) for field in done["confirm"]["fields"]] == [("Rol", "Tarde")]
    assert BusinessRole.objects.filter(name__in=["Tarde", "Cajero de tarde"]).count() == 2


def test_whoever_only_manages_roles_sees_the_person_and_the_role_said(olga, make_user):
    """No more than the write asks for: a role that gives managing roles and nothing else of the business."""
    manager = with_a_role_that_only(make_user, "base.manage_roles")

    assert card_of(manager, "base.role.assign", {"person": "luis", "role": "cajero"}) == FOUND[-1][2]
    assert card_of(manager, "base.role.update", {"role": "cajero", "name": "Caja"}) == FOUND[2][2]
    assert card_of(manager, "base.role.delete", {"role": "de tarde"}) == FOUND[3][2]


def test_whoever_only_runs_the_business_sees_the_person_whose_way_in_goes(olga, make_user):
    manager = with_a_role_that_only(make_user, "base.administer_hub")

    assert card_of(manager, "base.person.pin_remove", {"person": "luis"}) == FOUND[0][2]
    assert card_of(manager, "base.person.badge_remove", {"person": "luis"}) == FOUND[1][2]


@pytest.mark.parametrize("write, arguments, _", FOUND)
@pytest.mark.parametrize("role", [Membership.Role.ACCOUNTANT, Membership.Role.EMPLOYEE])
def test_whoever_may_not_do_the_write_hears_no_name(olga, make_user, write, arguments, _, role):
    """The accountancy firm and an employee are not offered these writes: nothing is looked for and nobody is named."""
    person = asking(make_user("saas:4", host=A.key, role=role))

    plan = turn_as(person, call(write, arguments))

    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]
