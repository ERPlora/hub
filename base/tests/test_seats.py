"""The places of the plan a business's people take: one count, the one erplora.com stops an invitation with. Whoever
the SaaS's photo names takes a place before entering the hub; the accountancy firm, a person who left and ERPlora's
support take none. Employees › Personal and System › «Usage and plan» both read it."""

from base.models import Hub, Membership
from base.queries.seats import seats_taken
from base.tenancy.tests.business import A, B, HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def photo(slug, *members):
    Hub.objects.update_or_create(slug=slug, defaults={"status": "ready", "state": {"members": list(members)}})


def member(user_id, role):
    return {"user_id": user_id, "role": role, "email": f"{user_id}@example.com", "name": user_id}


def test_who_entered_and_who_the_photo_names_take_a_place_each_once(make_user):
    make_user("saas:olga", host=A.key, role=Membership.Role.OWNER)
    photo(A.key, member("olga", "hub_owner"), member("pau", "hub_employee"))

    assert seats_taken(A.key) == 2


def test_the_accountancy_firm_takes_no_place_entered_or_not(make_user):
    make_user("saas:olga", host=A.key, role=Membership.Role.OWNER)
    make_user("saas:firm", host=A.key, role=Membership.Role.ACCOUNTANT)
    photo(A.key, member("olga", "hub_owner"), member("firm", "hub_accountant"), member("tax", "hub_accountant"))

    assert seats_taken(A.key) == 1


def test_a_person_who_left_and_erplora_s_support_take_no_place(make_user):
    make_user("saas:olga", host=A.key, role=Membership.Role.OWNER)
    make_user("saas:gone", host=A.key, role=Membership.Role.EMPLOYEE, is_active=False)
    make_user("saas-support:help", host=A.key, role=Membership.SUPPORT)
    photo(A.key)

    assert seats_taken(A.key) == 1


def test_a_photo_member_that_cannot_be_read_takes_no_place():
    photo(A.key, member("", "hub_employee"), member("ghost", "superuser"), "pau")

    assert seats_taken(A.key) == 0


def test_each_business_counts_its_own_people(make_user):
    make_user("saas:olga", host=A.key, role=Membership.Role.OWNER)
    photo(A.key, member("olga", "hub_owner"))
    photo(B.key, member("bea", "hub_owner"), member("leo", "hub_employee"), member("ivo", "hub_manager"))

    assert (seats_taken(A.key), seats_taken(B.key)) == (1, 3)
