"""«Send from» (EMAIL_INBOX-F20) for the listing of each period's expenses (EXPENSE-F18): with an address of the business's
own chosen in Settings, it leaves from there, as the person who chose it, to any address, such as the accountancy firm's;
without it, from ERPlora's to the business's people only. The business's mail is replaced here by what it would answer:
which addresses the person may send from and what became of the letter handed to the app that keeps them."""

import pytest
from django.core import mail
from live.errors import InvalidPayload

from apps.expense.tests.conftest import HUB_DB, A, ctx_for, run
from apps.expense.tests.test_services_sending import emails, sending, settings
from apps.invoice.tests.emailed import CITAS, mailbox, owned
from base import business_mail

__all__ = ["mailbox", "sending"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("mailbox")]

UPDATE = "expense.settings.update"
FIRM = "facturas@gestoria.example"
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@pytest.fixture(autouse=True)
def business(in_business_a):
    owned()


def stored():
    from apps.expense.models import Settings

    return Settings.objects.values_list("send_from", "send_from_by", "send_to").get()


def test_the_settings_offer_the_addresses_the_reader_may_send_from():
    out = run("expense.settings.get", {})

    assert (out.senders, out.send_from) == ([CITAS], "")


def test_from_an_address_of_the_business_s_own_the_listing_goes_to_anyone_chosen():
    out = run(UPDATE, {"send_enabled": True, "send_from": "Citas@Salon.example", "send_to": [FIRM]})

    assert (out.send_from, out.send_to) == (CITAS, [FIRM])
    assert stored() == (CITAS, "tester", [FIRM])


def test_an_address_the_person_may_not_send_from_is_refused_in_its_field():
    with pytest.raises(InvalidPayload) as refused:
        run(UPDATE, {"send_enabled": True, "send_from": "otra@salon.example", "send_to": [FIRM]})

    assert refused.value.fields == {"send_from": "You cannot send from that address."}


def test_someone_who_may_not_send_from_it_cannot_change_whom_it_goes_to(mailbox):
    run(UPDATE, {"send_enabled": True, "send_from": CITAS, "send_to": [FIRM]})
    mailbox["senders"] = []

    with pytest.raises(InvalidPayload) as refused:
        run(UPDATE, {"send_to": ["otra@gestoria.example"]}, ctx_for(actor="marta"))

    assert set(refused.value.fields) == {"send_from"}
    assert stored() == (CITAS, "tester", [FIRM])


def test_the_rest_of_the_settings_is_saved_by_anyone_who_manages_them(mailbox):
    run(UPDATE, {"send_enabled": True, "send_from": CITAS, "send_to": [FIRM]})
    mailbox["senders"] = []

    assert run(UPDATE, {"send_every": "month"}, ctx_for(actor="marta")).send_every == "month"
    assert stored() == (CITAS, "tester", [FIRM])


def test_back_to_erplora_s_address_it_goes_only_to_people_of_the_business_again():
    run(UPDATE, {"send_enabled": True, "send_from": CITAS, "send_to": [FIRM]})

    with pytest.raises(InvalidPayload) as refused:
        run(UPDATE, {"send_from": ""})

    assert set(refused.value.fields) == {"send_to"}
    assert run(UPDATE, {"send_from": "", "send_to": ["ana@example.com"]}).send_from == ""
    assert stored() == ("", "", ["ana@example.com"])


def test_the_listing_leaves_from_the_address_chosen_as_whoever_chose_it(mailbox, sending):
    settings(send_from=CITAS, send_from_by="tester", send_to=[FIRM])

    sending()

    [(scope, address, letter, sent_by)] = mailbox["sent"]
    assert (scope, address, sent_by) == (A, CITAS, "tester")
    assert (letter.to, letter.reply_to, letter.content_type) == (FIRM, "", XLSX)
    assert mail.outbox == []
    assert emails() == [(FIRM, "sent", "")]


def test_an_owner_without_an_email_does_not_stop_it(mailbox, sending):
    owned(email="")
    settings(send_from=CITAS, send_from_by="tester", send_to=[FIRM])

    sending()

    assert emails() == [(FIRM, "sent", "")]


@pytest.mark.parametrize(
    "why",
    [business_mail.REFUSED, business_mail.UNAVAILABLE, business_mail.PASSWORD_REJECTED, business_mail.SIGNED_OUT],
)
def test_what_the_account_s_server_did_not_take_is_kept_with_its_reason(mailbox, sending, why):
    from apps.expense.models import PeriodEmail

    mailbox["refuse"] = why
    settings(send_from=CITAS, send_from_by="tester", send_to=[FIRM])

    sending()

    assert emails() == [(FIRM, "failed", why)]
    assert why in PeriodEmail.Failure.values
