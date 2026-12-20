"""From ERPlora's address a sale's receipt (SALE-F45) goes only to one of the business's people, who forwards it to the
customer: never to an address typed freely, which would let anyone send as ERPlora to strangers."""

import dataclasses

import pytest
from django.core import mail
from django.utils import translation
from live.errors import InvalidPayload

from apps.invoice.tests.emailed import ANA, LUIS, owned
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.queries.receipt_emails import REASONS
from apps.sale.services import receipt_emails as service
from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run
from apps.sale.tests.test_receipt_emails import asked, kept, owner, send
from apps.sale.tests.test_receipt_pdf import bar, charge

__all__ = ["bar", "owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("bar", "owner")]

STRANGER = "stranger@example.com"


@pytest.fixture
def pablo(make_user):
    """Pablo, a waiter of the business with his own account, «pablo@example.com», who does not see his colleagues'
    contact details."""
    user = make_user("saas:6", role="hub_employee")
    user.email, user.first_name = "pablo@example.com", "Pablo"
    user.save(update_fields=["email", "first_name"])
    return dataclasses.replace(ctx_for("hub_employee"), actor=user)


def test_a_receipt_never_goes_to_someone_outside_the_business():
    with pytest.raises(InvalidPayload) as refused:
        asked(charge(), to=STRANGER)
    assert refused.value.fields == {"to": "From ERPlora's address the email only goes to someone of the business, who forwards it."}
    assert (ReceiptEmail.objects.count(), mail.outbox) == (0, [])


def test_the_refusal_is_said_in_the_reader_s_language():
    with pytest.raises(InvalidPayload) as refused:
        asked(charge(), ctx_for(language="es"), to=STRANGER)
    assert refused.value.fields == {
        "to": "Desde la dirección de ERPlora el correo solo va a alguien del negocio, que lo reenvía."
    }


def test_it_goes_to_the_person_of_the_business_chosen(send):
    send(charge(), to=LUIS)
    assert [message.to for message in mail.outbox] == [[LUIS]]


def test_the_window_offers_whoever_sends_it_and_no_colleague_to_whom_does_not_see_their_contact(pablo):
    his = charge(ctx=pablo)
    offered = run("sale.email.list", {"sale_id": str(his.id)}, pablo).recipients
    assert [(person.name, person.email) for person in offered] == [("Pablo", "pablo@example.com")]


def test_someone_who_left_meanwhile_is_not_sent_it_and_it_says_why():
    out = asked(charge(), to=LUIS)
    owned(team=(ANA,))  # Luis is no longer one of the business's people when it is delivered.
    service.deliver(A, out.id)
    assert (kept(out).status, kept(out).error_code, mail.outbox) == ("failed", "sale.email_not_a_member", [])
    with translation.override("es"):
        assert str(REASONS["sale.email_not_a_member"]) == (
            "Esa dirección ya no es de nadie del negocio. Elige a otra persona y vuelve a enviarlo."
        )
