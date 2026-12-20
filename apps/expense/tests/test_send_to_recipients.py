"""The listing of each period's expenses (EXPENSE-F18) leaves from ERPlora's address, so it goes only to the business's
own people (the accountancy firm, once invited to the business, is one of them): never to an address typed freely."""

import dataclasses
import datetime as dt

import pytest
from django.core import mail
from django.utils import translation
from live.errors import InvalidPayload

from apps.expense.tests.conftest import HUB_DB, ctx_for, run
from apps.expense.tests.test_services_sending import ANA, LUIS, emails, sending, settings
from apps.invoice.tests.emailed import owned
from base.sensitive import VIEW_TEAM_CONTACT

__all__ = ["sending"]

pytestmark = HUB_DB

UPDATE = "expense.settings.update"
STRANGER = "stranger@example.com"


@pytest.fixture(autouse=True)
def accountancy_firm(in_business_a):
    """Ana and Luis, of the accountancy firm, are people of the business."""
    owned(team=(ANA, LUIS))


@pytest.fixture
def marta(django_user_model):
    from base.models import Membership
    from base.tenancy.tests.business import A

    user = django_user_model.objects.create_user(username="saas:8", email="marta@example.com", first_name="Marta")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.MANAGER)
    return user


def test_the_listing_is_never_set_to_go_to_someone_outside_the_business():
    with pytest.raises(InvalidPayload) as refused:
        run(UPDATE, {"send_enabled": True, "send_to": [ANA, STRANGER]})
    assert refused.value.fields == {
        "send_to": "From ERPlora's address the email only goes to someone of the business, who forwards it."
    }


def test_the_refusal_is_said_in_the_reader_s_language():
    with pytest.raises(InvalidPayload) as refused:
        run(UPDATE, {"send_enabled": True, "send_to": [STRANGER]}, ctx_for(language="es"))
    assert refused.value.fields == {
        "send_to": "Desde la dirección de ERPlora el correo solo va a alguien del negocio, que lo reenvía."
    }


def test_people_of_the_business_are_kept_whatever_the_capitals():
    out = run(UPDATE, {"send_enabled": True, "send_to": ["Ana@Gestoria.es", LUIS]})
    assert out.send_to == ["Ana@Gestoria.es", LUIS]


def test_the_settings_offer_whoever_reads_them_first_and_then_the_business_s_people(marta):
    ctx = dataclasses.replace(ctx_for("hub_manager"), actor=marta)
    assert VIEW_TEAM_CONTACT in ctx.permissions
    offered = run("expense.settings.get", {}, ctx).recipients
    assert [person.email for person in offered] == ["marta@example.com", "olga@example.com", ANA, LUIS]


def test_someone_who_is_no_longer_of_the_business_is_not_sent_it_and_it_says_why(sending):
    settings(send_to=[ANA, LUIS])
    owned(team=(ANA,))  # Luis left the business after it was set.
    sending()
    assert [message.to for message in mail.outbox] == [[ANA]]
    assert emails() == [(ANA, "sent", ""), (LUIS, "failed", "not_a_member")]
    from apps.expense.models import PeriodEmail

    with translation.override("es"):
        assert str(PeriodEmail.Failure.NOT_A_MEMBER.label) == "El correo ya no es de nadie del negocio"


def test_a_period_already_set_to_someone_outside_is_refused_when_it_is_sent(sending):
    """Settings saved before only people of the business were taken: nothing leaves to the stranger."""
    settings(send_to=[STRANGER])
    sending(dt.datetime(2026, 12, 31, 23, 10, tzinfo=dt.UTC))
    assert (mail.outbox, emails()) == ([], [(STRANGER, "failed", "not_a_member")])
