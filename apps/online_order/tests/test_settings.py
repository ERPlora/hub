"""The settings of Online orders (``online_order.settings.*``): whether orders go in on their own, whether tables
order only within the opening hours of Schedules and whether customers order ahead for delivery. All come off from the
factory, a save changes only what it sends, records its event and is the owner's and the admin's; each business keeps
its own."""

import pytest
from live.errors import PermissionDenied
from live.models import OutboxEvent

from apps.online_order.models import Settings
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def settings(ctx=None):
    return run("online_order.settings.get", {}, ctx)


def update(data: dict, ctx=None):
    return run("online_order.settings.update", data, ctx)


def saved_events() -> list[dict]:
    return list(OutboxEvent.objects.filter(name="online_order.settings.updated").values_list("payload", flat=True))


def test_until_saved_both_come_off_and_nothing_is_written():
    read = settings()
    assert (read.auto_accept, read.only_when_open) == (False, False)
    assert Settings.objects.count() == 0


def test_a_save_changes_only_what_it_sends_and_says_what_changed():
    update({"auto_accept": True})
    read = update({"only_when_open": True})
    assert (read.auto_accept, read.only_when_open) == (True, True)
    assert Settings.objects.get().updated_by == "tester"
    assert saved_events() == [{"fields": ["auto_accept"]}, {"fields": ["only_when_open"]}]


def test_a_save_without_changes_writes_nothing():
    update({})
    assert (Settings.objects.count(), saved_events()) == (0, [])


def test_orders_ahead_for_delivery_come_off_and_the_owner_turns_them_on():
    assert settings().delivery_orders is False
    read = update({"delivery_orders": True})
    assert (read.delivery_orders, read.pickup_orders, settings().delivery_orders) == (True, False, True)
    assert saved_events() == [{"fields": ["delivery_orders"]}]


def test_the_settings_say_whether_the_week_of_schedules_is_confirmed():
    assert settings().hours_confirmed is False
    run("schedule.week.confirm", {}, ctx_for("hub_owner"))
    assert settings().hours_confirmed is True


def test_reading_the_week_needs_no_right_in_schedules():
    owner = ctx_for(permissions={"online_order.manage_settings"})
    assert settings(owner).hours_confirmed is False


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_the_owner_and_the_admin_read_or_change_them(role):
    with pytest.raises(PermissionDenied):
        settings(ctx_for(role))
    with pytest.raises(PermissionDenied):
        update({"auto_accept": True}, ctx_for(role))
    assert Settings.objects.count() == 0


def test_each_business_keeps_its_own(hub_b):
    update({"auto_accept": True})
    with use_hub(hub_b):
        assert settings(ctx_for(scope=B)).auto_accept is False
    assert settings().auto_accept is True
