"""The settings of the appointment app (APPOINTMENT-F19)."""

import pytest
from live.errors import InvalidPayload, PermissionDenied

from apps.appointment.models.settings import Settings

from .conftest import HUB_DB, run
from .write_checks import events, refused

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]


def test_the_settings_save_only_what_is_sent_and_tell_only_a_change():
    out = run("appointment.settings.update", {"slot_interval": 30})
    assert (out.slot_interval, out.default_duration) == (30, 60)
    assert (
        Settings.objects.count() == 1
        and len(events("appointment.settings.updated")) == 1
    )
    run("appointment.settings.update", {"slot_interval": 30})
    assert len(events("appointment.settings.updated")) == 1
    out = run("appointment.settings.update", {"offer_rebooking": False})
    assert out.offer_rebooking is False
    assert len(events("appointment.settings.updated")) == 2
    assert run("appointment.settings.get").offer_rebooking is False
    run("appointment.settings.update", {"calendar_start_hour": 9})
    error = refused(
        "invalid_payload",
        lambda: run("appointment.settings.update", {"calendar_end_hour": 9}),
        InvalidPayload,
    )
    assert "calendar_end_hour" in error.fields
    with pytest.raises(PermissionDenied):
        run("appointment.settings.update", {"slot_interval": 15}, role="hub_manager")


def test_both_hours_sent_upside_down_say_why_under_the_end():
    error = refused(
        "invalid_payload",
        lambda: run(
            "appointment.settings.update",
            {"calendar_start_hour": 9, "calendar_end_hour": 7},
        ),
        InvalidPayload,
    )
    assert error.fields == {
        "calendar_end_hour": "The calendar has to end after it starts."
    }
