"""The tables' codes can be followed live: a new code, and any change to the tables, re-run the list."""

from live.live_registry import live_registry

from apps.online_order import events


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_list_follows_its_codes_and_the_tables():
    assert live_registry.subscribable["online_order.qr_code.list"] == [
        events.QR_CODE_REGENERATED,
        "table.table.created",
        "table.table.updated",
        "table.table.deleted",
        "table.zone.created",
        "table.zone.updated",
        "table.zone.deleted",
    ]


def test_the_delivery_zones_follow_their_own_changes():
    assert live_registry.subscribable["online_order.delivery_zone.list"] == [
        events.DELIVERY_ZONE_CREATED,
        events.DELIVERY_ZONE_UPDATED,
        events.DELIVERY_ZONE_DELETED,
    ]


def test_the_settings_follow_their_own_changes_and_the_week_of_schedules():
    assert live_registry.subscribable["online_order.settings.get"] == [
        events.SETTINGS_UPDATED,
        "schedule.week.updated",
        "schedule.settings.updated",
    ]
