"""Saving the expense settings (EXPENSE-F18, EXPENSE-F19): only what is sent changes, the sending to the accountant
counts from when it is turned on or its frequency changes, and turning it on asks for an email."""

import datetime as dt

import pytest
from live.errors import InvalidPayload, PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.expense.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.emailed import owned

pytestmark = HUB_DB


@pytest.fixture(autouse=True)
def accountancy_firm(in_business_a):
    """Ana and Luis, of the accountancy firm, are people of the business: the listing only goes to people of it."""
    owned(team=("ana@gestoria.es", "luis@gestoria.es"))

MADRID = "Europe/Madrid"
NOON = dt.datetime(2026, 11, 14, 11, 0, tzinfo=dt.UTC)
UPDATE = "expense.settings.update"


def saved():
    from apps.expense.models import Settings

    return Settings.objects.get()


def told() -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name="expense.settings.updated").order_by("id")]


def test_only_what_is_sent_changes_and_the_change_is_told():
    run(UPDATE, {"remind_enabled": True})
    out = run(UPDATE, {"remind_days": 7})
    assert (out.remind_enabled, out.remind_days, out.send_every) == (True, 7, "quarter")
    assert (saved().remind_enabled, saved().remind_days, saved().updated_by) == (True, 7, "tester")
    assert told() == [{"fields": ["remind_enabled"]}, {"fields": ["remind_days"]}]


def test_saving_what_it_already_has_tells_nothing_new():
    run(UPDATE, {"remind_days": 5})
    run(UPDATE, {"remind_days": 5})
    assert told() == [{"fields": ["remind_days"]}]


def test_turning_the_sending_on_starts_it_now(at):
    at((MADRID, NOON))
    out = run(UPDATE, {"send_enabled": True, "send_to": ["ana@gestoria.es", "luis@gestoria.es"]})
    assert (out.send_enabled, out.send_to) == (True, ["ana@gestoria.es", "luis@gestoria.es"])
    assert saved().sending_since == NOON


def test_changing_the_frequency_starts_the_sending_again(at):
    at((MADRID, NOON))
    run(UPDATE, {"send_enabled": True, "send_to": ["ana@gestoria.es"]})
    later = NOON + dt.timedelta(days=3)
    at((MADRID, later))
    run(UPDATE, {"send_to": ["luis@gestoria.es"]})
    assert saved().sending_since == NOON
    run(UPDATE, {"send_every": "month"})
    assert saved().sending_since == later


def test_turning_the_sending_off_forgets_when_it_started(at):
    at((MADRID, NOON))
    run(UPDATE, {"send_enabled": True, "send_to": ["ana@gestoria.es"]})
    run(UPDATE, {"send_enabled": False})
    assert (saved().send_enabled, saved().sending_since, saved().send_to) == (False, None, ["ana@gestoria.es"])


def test_the_sending_is_never_on_without_an_email():
    with pytest.raises(InvalidPayload) as refused:
        run(UPDATE, {"send_enabled": True})
    assert refused.value.fields == {"send_to": "Write at least one email."}
    run(UPDATE, {"send_enabled": True, "send_to": ["ana@gestoria.es"]})
    with pytest.raises(InvalidPayload):
        run(UPDATE, {"send_to": []})
    assert saved().send_to == ["ana@gestoria.es"]


def test_an_email_that_is_not_one_is_refused_and_the_rest_are_kept_tidy():
    with pytest.raises(ValidationError) as refused:
        run(UPDATE, {"send_to": ["ana@gestoria.es", "luis at gestoria"]})
    assert refused.value.errors()[0]["loc"] == ("send_to", 1)
    out = run(UPDATE, {"send_to": [" ana@gestoria.es ", "Ana@Gestoria.es", "luis@gestoria.es"]})
    assert out.send_to == ["ana@gestoria.es", "luis@gestoria.es"]


def test_the_days_before_the_due_date_are_never_negative():
    with pytest.raises(ValidationError):
        run(UPDATE, {"remind_days": -1})
    assert run(UPDATE, {"remind_days": 0}).remind_days == 0


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
def test_only_whoever_manages_the_settings_changes_them(role):
    with pytest.raises(PermissionDenied):
        run(UPDATE, {"remind_enabled": True}, ctx_for(role))
    assert run(UPDATE, {"remind_enabled": True}, ctx_for("hub_manager")).remind_enabled is True
