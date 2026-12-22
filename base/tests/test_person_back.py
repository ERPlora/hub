"""A person removed from the business on erplora.com, invited again and accepted: the SaaS's photo that lists them again
gives them back their access with what the business kept of them (BASE-F80).

Whoever is still out keeps no way in, and whoever never entered the business waits for their first entry with their
account, whatever they have elsewhere. The business is ``hub_a``; ``B`` is another one.
"""

import uuid

import pytest
from live.context import Scope, system_context

from base import queries, services
from base.models import HubUser, Membership
from base.services import hub_registry, sessions
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs
from base.tests.test_access_badge import badge, with_badge
from base.tests.test_access_pin import a_device, door, pin, with_pin
from base.tests.test_auth_views import A, B, ON_HUB_A
from base.tests.test_hub_users import ANA_ID, OLGA_ID, SYSTEM, account_copy, photo

pytestmark = ON_HUB_A

OWNER = (OLGA_ID, "Olga", "olga@example.com", "hub_owner")
ANA = (ANA_ID, "Ana", "ana@example.com", "hub_employee")
ANA_USERNAME = f"saas:{ANA_ID}"
PIN = "4826"
CARD = "04a1b2c3"


def apply(version: int, *members, **business) -> None:
    hub_registry.hub_state_apply(SYSTEM, photo(version, *members, **business))


def role_of_ana(host: str = A) -> str | None:
    return Membership.objects.filter(user__username=ANA_USERNAME, host=host).values_list("role", flat=True).first()


def ana_in_employees(hub) -> dict | None:
    with use_hub(hub):
        return next((person for person in queries.people.people_of(hub.slug) if person["id"] == ANA_USERNAME), None)


@pytest.fixture
def ana(hub_a):
    """Ana, who works in the business: the photo lists her and she has entered with her account."""
    user = account_copy(ANA_ID, name="Ana")
    Membership.objects.create(user=user, host=A, role="hub_employee")
    apply(1, OWNER, ANA)
    return user


@pytest.fixture
def credential(ana, client, hub_a):
    """Ana's PIN, on a shared till of the business."""
    with use_hub(hub_a):
        a_device(client)
        return with_pin(ana, PIN)


class TestBackInTheBusiness:
    def test_their_face_is_on_the_till_again_and_their_pin_opens_it(self, client, credential):
        apply(2, OWNER)
        apply(3, OWNER, ANA)

        assert [face["name"] for face in door(client)["people"]] == ["Ana"]
        assert pin(client, credential.pk, PIN).status_code == 200

    def test_their_badge_opens_the_till_again(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_badge(ana, CARD)
        apply(2, OWNER)

        apply(3, OWNER, ANA)

        assert badge(client, CARD).status_code == 200

    def test_employees_shows_them_as_someone_who_has_entered(self, ana, hub_a):
        # Without a PIN or a badge too: they had come in with their account.
        apply(2, OWNER)
        assert ana_in_employees(hub_a) is None

        apply(3, OWNER, ANA)

        assert ana_in_employees(hub_a)["entered"] is True

    def test_they_come_back_with_the_role_of_the_new_invitation(self, ana):
        apply(2, OWNER)

        apply(3, OWNER, (ANA_ID, "Ana", "ana@example.com", "hub_manager"))

        assert role_of_ana() == "hub_manager"

    def test_they_come_back_too_while_they_work_in_another_business(self, client, ana, credential):
        Membership.objects.create(user=ana, host=B, role="hub_manager")
        apply(2, OWNER)

        apply(3, OWNER, ANA)

        assert pin(client, credential.pk, PIN).status_code == 200
        assert (role_of_ana(), role_of_ana(B)) == ("hub_employee", "hub_manager")

    def test_the_photos_that_come_later_keep_ruling_their_role(self, ana):
        apply(2, OWNER)
        apply(3, OWNER, ANA)

        apply(4, OWNER, (ANA_ID, "Ana", "ana@example.com", "hub_manager"))

        assert role_of_ana() == "hub_manager"

    def test_they_can_leave_and_come_back_more_than_once(self, client, credential):
        for version in (2, 4):
            apply(version, OWNER)
            apply(version + 1, OWNER, ANA)

        assert pin(client, credential.pk, PIN).status_code == 200


class TestWhoIsStillOut:
    def test_neither_their_pin_nor_their_badge_nor_their_face_come_back(self, client, credential, hub_a):
        with use_hub(hub_a):
            credential.badge_digest = _digest(CARD)
            credential.save()
        apply(2, OWNER)
        # Later photos that still leave them out give nothing back.
        apply(3, OWNER)

        assert door(client)["people"] == []
        assert pin(client, credential.pk, PIN).status_code == 401
        assert badge(client, CARD).status_code == 401
        assert role_of_ana() is None

    def test_a_late_photo_from_before_they_left_gives_nothing_back(self, client, credential):
        apply(3, OWNER)

        apply(2, OWNER, ANA)

        assert role_of_ana() is None
        assert pin(client, credential.pk, PIN).status_code == 401

    def test_somebody_else_coming_back_does_not_bring_them(self, ana):
        eva_id = uuid.uuid7()
        eva = (eva_id, "Eva", "eva@example.com", "hub_employee")
        Membership.objects.create(user=account_copy(eva_id, name="Eva"), host=A, role="hub_employee")
        apply(2, OWNER, ANA, eva)
        apply(3, OWNER)

        apply(4, OWNER, eva)

        assert role_of_ana() is None
        assert Membership.objects.filter(user__username=f"saas:{eva_id}", host=A).exists()


class TestWhoNeverEntered:
    def test_a_person_with_an_account_in_another_business_waits_for_their_first_entry(self, hub_a):
        Membership.objects.create(user=account_copy(ANA_ID, name="Ana"), host=B, role="hub_manager")

        # Listed, taken out before ever entering, and listed again.
        apply(1, OWNER, ANA)
        apply(2, OWNER)
        apply(3, OWNER, ANA)

        assert role_of_ana() is None
        assert role_of_ana(B) == "hub_manager"
        assert ana_in_employees(hub_a)["entered"] is False

    def test_a_badge_given_before_their_first_entry_keeps_waiting_for_it(self, client, hub_a):
        user = account_copy(ANA_ID, name="Ana")
        with use_hub(hub_a):
            a_device(client)
            with_badge(user, CARD)
        apply(1, OWNER, ANA)
        apply(2, OWNER)

        apply(3, OWNER, ANA)

        assert badge(client, CARD).status_code == 401


def test_coming_back_to_one_business_opens_no_other(ana, hub_b):
    Membership.objects.create(user=ana, host=B, role="hub_employee")
    apply(1, OWNER, ANA, hub_id=hubs.HUB_B_ID, slug=B)
    apply(2, OWNER)
    apply(2, OWNER, hub_id=hubs.HUB_B_ID, slug=B)

    apply(3, OWNER, ANA)

    assert role_of_ana() == "hub_employee"
    assert role_of_ana(B) is None
    with use_hub(hub_b):
        assert not HubUser.objects.get(username=ANA_USERNAME).is_active


def test_the_people_operation_says_who_came_back(ana, hub_a):
    apply(2, OWNER)
    ctx = system_context(Scope("host", A))
    members = photo(3, OWNER, ANA).members

    with use_hub(hub_a):
        answer = sessions.hub_user_sync(ctx, sessions.HubUserSyncIn(members=members))

    assert answer.returned == [ANA_USERNAME]


def _digest(card: str) -> str:
    from base import access

    return access.badge_digest(access.clean_badge(card), key=services.devices.badge_key())
