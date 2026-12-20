"""ERPlora's address only takes a business's mail to the business's own people, who forward it: never to an address
typed freely, which would let anyone send as ERPlora to strangers."""

import uuid

import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from live.context import OperationContext, system_context

from base import business_mail
from base.models import Hub, Membership
from base.sensitive import VIEW_TEAM_CONTACT
from base.tenancy.tests.business import A, B, HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

KEY = uuid.UUID("01a16000-0000-7000-8000-0000000000bb")


def letter(to: str) -> business_mail.Letter:
    return business_mail.Letter(to=to, subject="Quote PRE-2026-000001", body="Hello", key=KEY)


def photo(*members: dict, scope=A) -> None:
    Hub.objects.filter(slug=scope.key).update(state={"members": list(members)})


def member(user_id: str, role: str, email: str, name: str = "") -> dict:
    return {"user_id": user_id, "role": role, "email": email, "name": name or user_id}


@pytest.fixture
def luis(db):
    user = get_user_model().objects.create_user(username="saas:7", email="luis@salon.example", first_name="Luis")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.EMPLOYEE)
    return user


def as_person(user, *permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor=user, permissions=frozenset(permissions))


# What leaves from ERPlora's address


def test_a_letter_to_someone_outside_the_business_never_reaches_the_mail_server():
    photo(member("1", "hub_owner", "olga@salon.example"))

    with pytest.raises(business_mail.NotSent) as refused:
        business_mail.send(A, letter("stranger@example.com"))

    assert (refused.value.code, mail.outbox) == (business_mail.NOT_A_MEMBER, [])


def test_a_person_of_the_business_gets_it_whatever_the_capitals():
    photo(member("1", "hub_owner", "olga@salon.example"), member("3", "hub_employee", "Ana@Salon.Example"))

    business_mail.send(A, letter("ana@SALON.example"))

    [sent] = mail.outbox
    assert sent.to == ["ana@SALON.example"]


def test_a_person_who_already_entered_is_one_of_the_business(luis):
    photo(member("1", "hub_owner", "olga@salon.example"))

    business_mail.send(A, letter("luis@salon.example"))

    assert [sent.to for sent in mail.outbox] == [["luis@salon.example"]]


def test_a_person_of_another_business_is_a_stranger_here():
    photo(member("1", "hub_owner", "olga@salon.example"))
    photo(member("9", "hub_owner", "bea@bar.example"), scope=B)

    with pytest.raises(business_mail.NotSent) as refused:
        business_mail.send(A, letter("bea@bar.example"))

    assert (refused.value.code, mail.outbox) == (business_mail.NOT_A_MEMBER, [])


def test_a_notice_of_the_platform_goes_to_the_address_it_carries():
    """The chat's answer to a customer who wrote first, giving that address: nobody of the business typed it."""
    photo(member("1", "hub_owner", "olga@salon.example"))

    business_mail.send_notice(letter("visitor@example.com"))

    assert [sent.to for sent in mail.outbox] == [["visitor@example.com"]]


# Whom a person may choose


def test_whoever_sees_the_team_s_contact_details_may_choose_anyone_of_the_business_themselves_first(luis):
    photo(
        member("1", "hub_owner", "olga@salon.example", "Olga"),
        member("2", "hub_manager", "", "Pepe"),
        member("3", "hub_accountant", "gestoria@asesores.example", "Asesores"),
    )

    chosen = business_mail.recipients(as_person(luis, VIEW_TEAM_CONTACT))

    assert chosen == [
        business_mail.Recipient("Luis", "luis@salon.example"),
        business_mail.Recipient("Olga", "olga@salon.example"),
        business_mail.Recipient("Asesores", "gestoria@asesores.example"),
    ]


def test_whoever_does_not_see_them_may_only_choose_themselves(luis):
    photo(member("1", "hub_owner", "olga@salon.example", "Olga"))

    assert business_mail.recipients(as_person(luis)) == [business_mail.Recipient("Luis", "luis@salon.example")]


def test_a_caller_who_is_no_person_may_choose_nobody():
    photo(member("1", "hub_owner", "olga@salon.example", "Olga"))

    assert business_mail.recipients(system_context(A)) == []


def test_a_person_of_the_business_is_found_whatever_the_capitals():
    photo(member("1", "hub_owner", "Olga@Salon.Example"))

    assert business_mail.is_member(A, " olga@salon.EXAMPLE ")
    assert not business_mail.is_member(A, "olga@bar.example")
    assert not business_mail.is_member(A, "")
