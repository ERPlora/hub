"""What Automations calls Redsys's events: only the payment that charges the check is said as a charge, and a payment
made with Redsys's test terminal where money is real is said as a test, so that nobody takes it for money in."""

import json
from pathlib import Path

import pytest
from django.apps import apps

from apps.redsys import events


def said(language: str) -> dict[str, str]:
    """The words of Redsys's events in Automations, by event."""
    path = Path(apps.get_app_config("flow").path) / "frontend" / "locale" / f"{language}.json"
    words = json.loads(path.read_text(encoding="utf-8"))["flow"]["events"]
    return {name: words[name.replace(".", "__")].lower() for name in events.ALL}


@pytest.mark.parametrize(("language", "charged"), [("en", "charge"), ("es", "cobr")])
def test_only_the_payment_that_charges_the_check_is_said_as_charged(language, charged):
    assert [name for name, text in said(language).items() if charged in text] == [events.PAYMENT_PAID]


@pytest.mark.parametrize(("language", "test"), [("en", "test"), ("es", "prueba")])
def test_a_test_payment_is_said_as_a_test(language, test):
    assert test in said(language)[events.PAYMENT_TESTED]
