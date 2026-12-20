"""From ERPlora's address an invoice (INVOICE-F26) or a quote (INVOICE-F34) goes only to one of the business's people,
who forwards it to the customer: never to an address typed freely, which would let anyone send as ERPlora to strangers."""

import dataclasses

import pytest
from django.core import mail
from django.utils import translation
from live.errors import InvalidPayload

from apps.invoice.models import InvoiceEmail
from apps.invoice.queries.emails import REASONS
from apps.invoice.services import emails as service
from apps.invoice.tests.conftest import A, HUB_DB, ctx_for, run
from apps.invoice.tests.emailed import ANA, LUIS, asked, emails, kept, owned, owner, send
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import make_quote
from base.tenancy.context import current_alias

__all__ = ["owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner")]

STRANGER = "stranger@example.com"
NOT_ONE_OF_US = "From ERPlora's address the email only goes to someone of the business, who forwards it."


@pytest.fixture
def eva(make_user):
    """Eva, an administrator of the business who sends with her own account, «eva@example.com»."""
    user = make_user("saas:5")
    user.email, user.first_name = "eva@example.com", "Eva"
    user.save(update_fields=["email", "first_name"])
    return dataclasses.replace(ctx_for("hub_admin"), actor=user)


def test_an_invoice_never_goes_to_someone_outside_the_business():
    with pytest.raises(InvalidPayload) as refused:
        asked(manual(), to=STRANGER)
    assert refused.value.fields == {"to": NOT_ONE_OF_US}
    assert (InvoiceEmail.objects.count(), mail.outbox) == (0, [])


def test_a_quote_never_goes_to_someone_outside_the_business():
    quote = make_quote()
    with pytest.raises(InvalidPayload) as refused:
        run("invoice.quote_email.send", {"quote_id": str(quote.id), "to": STRANGER})
    assert set(refused.value.fields) == {"to"}
    assert (InvoiceEmail.objects.count(), mail.outbox) == (0, [])


def test_the_refusal_is_said_in_the_reader_s_language():
    with pytest.raises(InvalidPayload) as refused:
        asked(manual(), ctx_for(language="es"), to=STRANGER)
    assert refused.value.fields == {"to": "Desde la dirección de ERPlora el correo solo va a alguien del negocio, que lo reenvía."}


def test_it_goes_to_the_person_of_the_business_chosen_whatever_the_capitals(send):
    send(manual(), to="Luis@Example.com")
    assert [message.to for message in mail.outbox] == [["Luis@Example.com"]]


def test_by_default_it_goes_to_whoever_sends_it_never_to_the_customer_s_card(customer, eva, send):
    card = customer("Ana López", email="ana.lopez@cliente.example")
    send(manual(customer_id=str(card.id)), eva)
    assert [message.to for message in mail.outbox] == [["eva@example.com"]]


def test_the_window_offers_whoever_sends_it_first_and_then_the_business_s_people(eva):
    offered = [(person.name, person.email) for person in emails(manual(), eva).recipients]
    assert offered == [("Eva", "eva@example.com"), ("Olga", "olga@example.com"), ("Ana", ANA), ("Luis", LUIS)]


def test_a_quote_s_window_offers_them_too(eva):
    quote = make_quote()
    offered = run("invoice.quote_email.list", {"quote_id": str(quote.id)}, eva).recipients
    assert [person.email for person in offered] == ["eva@example.com", "olga@example.com", ANA, LUIS]


def test_someone_who_left_meanwhile_is_not_sent_it_and_it_says_why():
    out = asked(manual(), to=LUIS)
    owned(team=(ANA,))  # Luis is no longer one of the business's people when it is delivered.
    service.deliver(A, out.id)
    assert (kept(out).status, kept(out).error_code, mail.outbox) == ("failed", "invoice.email_not_a_member", [])
    with translation.override("es"):
        assert str(REASONS["invoice.email_not_a_member"]) == (
            "Esa dirección ya no es de nadie del negocio. Elige a otra persona y vuelve a enviarlo."
        )


def test_nothing_is_kept_on_its_way_while_the_refusal_rolls_back(django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()), pytest.raises(InvalidPayload):
        asked(manual(), to=STRANGER)
    assert (InvoiceEmail.objects.count(), mail.outbox) == (0, [])
