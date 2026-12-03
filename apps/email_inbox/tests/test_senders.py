"""The accounts a person may send from (EMAIL_INBOX-F20): those on whose access list they are, read by the business's
mail to offer «Send from» in Invoicing."""

import pytest
from django.apps import apps as django_apps
from live.errors import PermissionDenied

from base import business_mail

from .conftest import HUB_DB, as_person, make_account, run

pytestmark = HUB_DB


def test_a_person_may_send_from_the_accounts_they_see(make_user):
    luis = make_user("luis")
    citas = make_account("citas@salon.example", people=(luis.person,))
    info = make_account("info@salon.example", people=(luis.person,), status="password_rejected")
    make_account("pedidos@salon.example")

    out = run("email_inbox.account.senders", ctx=as_person(luis))

    assert [(row.id, row.address, row.status) for row in out.rows] == [
        (citas.id, "citas@salon.example", "connected"),
        (info.id, "info@salon.example", "password_rejected"),
    ]


def test_without_access_to_any_account_there_is_none_to_send_from(make_user):
    make_account("citas@salon.example")

    assert run("email_inbox.account.senders", ctx=as_person(make_user("luis"))).rows == []


def test_who_may_not_write_emails_may_not_ask(make_user):
    with pytest.raises(PermissionDenied):
        run("email_inbox.account.senders", ctx=as_person(make_user("luis"), role="hub_accountant"))


def test_the_business_mail_offers_them_with_why_one_does_not_send(make_user):
    luis = make_user("luis")
    make_account("citas@salon.example", people=(luis.person,))
    make_account("info@salon.example", people=(luis.person,), status="password_rejected")
    inbox = django_apps.get_app_config("email_inbox")

    assert inbox.mail_senders(as_person(luis)) == [
        ("citas@salon.example", ""),
        ("info@salon.example", business_mail.PASSWORD_REJECTED),
    ]


def test_who_may_not_write_emails_is_offered_none(make_user):
    luis = make_user("luis")
    make_account("citas@salon.example", people=(luis.person,))

    assert django_apps.get_app_config("email_inbox").mail_senders(as_person(luis, role="hub_accountant")) == []
