"""One way out for a business's letter: from one of its own addresses when the person chose one, else from ERPlora's to
one of its people, with the replies to the owner."""

from dataclasses import replace

import pytest
from django.core import mail

from base import business_mail
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.test_business_mail_recipients import member, photo
from base.tests.test_business_mail_senders import Mailboxes, apps, letter, luis

__all__ = ["apps", "in_business_a", "luis"]

pytestmark = HUB_DB

CITAS = "citas@salon.example"
OLGA = "olga@salon.example"


def test_from_an_address_of_the_business_s_own_no_reply_to_is_added():
    photo(member("1", "hub_owner", OLGA))

    assert business_mail.reply_to(A, CITAS) == ""


def test_from_erplora_s_address_the_replies_go_to_the_owner():
    photo(member("1", "hub_owner", OLGA), member("2", "hub_employee", "eva@salon.example"))

    assert business_mail.reply_to(A, "") == OLGA


def test_from_erplora_s_address_without_an_owner_s_email_there_is_nowhere_for_the_replies():
    photo(member("1", "hub_owner", ""))

    assert business_mail.reply_to(A, "") is None


def test_a_letter_with_an_address_chosen_leaves_from_there_as_the_person_who_chose_it(apps, luis):
    mailboxes = Mailboxes({"luis": [(CITAS, "")]})
    apps(mailboxes)

    business_mail.deliver(A, letter(), CITAS, "luis")

    assert [(ctx.actor, address, sent) for ctx, address, sent in mailboxes.sent] == [(luis, CITAS, letter())]
    assert mail.outbox == []


def test_a_letter_without_an_address_chosen_leaves_from_erplora_s_to_one_of_the_business_s_people(apps):
    mailboxes = Mailboxes({})
    apps(mailboxes)
    photo(member("1", "hub_owner", OLGA))

    business_mail.deliver(A, replace(letter(), to=OLGA))

    assert [sent.to for sent in mail.outbox] == [[OLGA]]
    assert mailboxes.sent == []


def test_from_erplora_s_address_it_never_goes_to_someone_outside_the_business():
    photo(member("1", "hub_owner", OLGA))

    with pytest.raises(business_mail.NotSent) as refused:
        business_mail.deliver(A, letter())

    assert refused.value.code == business_mail.NOT_A_MEMBER
    assert mail.outbox == []
