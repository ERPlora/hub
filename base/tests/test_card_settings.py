"""Which writes change settings (``base.assistant.card_settings``): what an app, or the person, keeps once, never a
record of their own. Their card has no datum that is what the write is about, so its line names every one, the first
too: a bare «¡Gracias por su visita!» reads as if something called so were changed."""

import pytest
from live.operations import get

from base.assistant import card_settings


@pytest.mark.parametrize(
    "write",
    [
        "sale.settings.update",
        # A record it sends is a setting's value (the default tax category), not what it changes.
        "service.settings.update",
        # The printer of a function said by its name: a read of the settings finds it, but an app keeps its settings
        # once, with no record of their own to name.
        "printing.settings.update",
        "inventory.config.update",
        "invoice.issuer.update",
        "invoice.quote_numbering.update",
        "base.access.settings_update",
        "base.profile.update",
        "base.profile.preferences_set",
    ],
)
def test_a_change_that_names_no_record_of_its_own_changes_settings(write):
    assert card_settings.changes_settings(get(write)) is True


@pytest.mark.parametrize(
    "write",
    [
        # A change of a record names it: by its id, or by words its own read finds.
        "service.service.update",
        "customer.customer.update",
        "flow.flow.update",
        # A role said by its name, which base's read of roles finds.
        "base.role.update",
        # Records no read of their own names: only their id says them, also under another name (``account_id``).
        "sale.department.update",
        "email_inbox.account.update",
        # What makes a record, or acts on one, is no change of settings.
        "service.service.create",
        "base.file.rename",
        "tip.pool.settle",
        # A day of the week is what setting its hours touches.
        "schedule.week.set_day",
    ],
)
def test_a_write_over_a_record_or_that_makes_one_does_not(write):
    assert card_settings.changes_settings(get(write)) is False
