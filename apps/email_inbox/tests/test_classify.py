"""«Important» and «Other» decided by the email's own headers (``classify``): newsletters, publicity, automatic answers
and bounces go to «Other»; a person's email stays, also one a machine sends on a person's behalf; what was chosen for
the sender in the account decides over everything else."""

import pytest

from apps.email_inbox import classify
from apps.email_inbox.models import View

PERSON = "ana@cliente.example"


@pytest.mark.parametrize(
    "headers",
    [
        {"list-unsubscribe": "<https://news.example/unsubscribe>"},
        {"list-id": "Offers <offers.news.example>"},
        {"precedence": "bulk"},
        {"precedence": "List"},
        {"precedence": " junk "},
        {"auto-submitted": "auto-replied"},
        {"auto-submitted": "auto-replied; owner-email=ana@cliente.example"},
        {"x-autoreply": "yes"},
        {"x-autorespond": "Out of office"},
        {"content-type": 'multipart/report; report-type=delivery-status; boundary="B"'},
        {"content-type": "multipart/report; report-type=\"delivery-status\"; boundary=B"},
        {"return-path": "<>"},
    ],
)
def test_newsletters_automatic_answers_and_bounces_go_to_other(headers):
    assert classify.view_of(headers, PERSON) == View.OTHER


def test_an_email_without_a_sender_is_a_bounce():
    assert classify.view_of({}, "") == View.OTHER


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"auto-submitted": "auto-generated"},
        {"auto-submitted": "no"},
        {"precedence": "first-class"},
        {"return-path": "<ana@cliente.example>"},
        {"content-type": "multipart/report; report-type=disposition-notification; boundary=B"},
    ],
)
def test_a_persons_email_stays_important_also_one_a_machine_sends_for_a_person(headers):
    assert classify.view_of(headers, PERSON) == View.IMPORTANT


def test_what_was_chosen_for_the_sender_decides_over_its_headers():
    assert classify.view_of({"list-unsubscribe": "<x>"}, PERSON, chosen=View.IMPORTANT) == View.IMPORTANT
    assert classify.view_of({}, PERSON, chosen=View.OTHER) == View.OTHER
