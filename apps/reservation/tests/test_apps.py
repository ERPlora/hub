"""The reservation app declares its module metadata, its menu, its permissions and what each role gets."""

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs

from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.roles import grants_by_role

PERMISSIONS = [
    "reservation.view_reservation",
    "reservation.add_reservation",
    "reservation.change_reservation",
    "reservation.delete_reservation",
    "reservation.view_timeslot",
    "reservation.change_timeslot",
    "reservation.view_blockeddate",
    "reservation.change_blockeddate",
    "reservation.view_waitlistentry",
    "reservation.change_waitlistentry",
    "reservation.view_settings",
    "reservation.manage_settings",
]
#: Deleting a reservation for good is the owner's and the admin's (cancelling keeps it, with its reason).
ADMIN_ONLY = {"reservation.delete_reservation"}
#: The host or the waiter at the door (WORKBOOK «Referencia adoptada», duda 1): takes, confirms, seats,
#: edits and cancels reservations and keeps the waitlist; the slots, the blocked days and the rules are
#: the manager's.
EMPLOYEE = {
    "reservation.view_reservation",
    "reservation.add_reservation",
    "reservation.change_reservation",
    "reservation.view_timeslot",
    "reservation.view_blockeddate",
    "reservation.view_waitlistentry",
    "reservation.change_waitlistentry",
    "reservation.view_settings",
}

OPERATIONS = {
    "reservation.reservation.list",
    "reservation.reservation.get",
    "reservation.availability.day",
    "reservation.availability.tables",
    "reservation.time_slot.list",
    "reservation.time_slot.get",
    "reservation.blocked_date.list",
    "reservation.blocked_date.get",
    "reservation.waitlist.list",
    "reservation.waitlist.get",
    "reservation.settings.get",
    "reservation.reservation.create",
    "reservation.reservation.update",
    "reservation.reservation.confirm",
    "reservation.reservation.seat",
    "reservation.reservation.complete",
    "reservation.reservation.cancel",
    "reservation.reservation.no_show",
    "reservation.reservation.delete",
    "reservation.reservation.release_unconfirmed",
    "reservation.time_slot.create",
    "reservation.time_slot.delete",
    "reservation.blocked_date.create",
    "reservation.blocked_date.delete",
    "reservation.waitlist.create",
    "reservation.waitlist.update",
    "reservation.waitlist.convert",
    "reservation.waitlist.delete",
    "reservation.settings.update",
    "reservation.customer.reassign",
    "reservation.customer.erase",
    "reservation.reservation.mark_seated",
    "reservation.reservation.check",
    "reservation.reservation.check_change",
    "reservation.waitlist.check_convert",
    "reservation.reservation.named",
    "reservation.reservation.find",
    "reservation.waitlist.find",
    "reservation.reservation.table",
    "reservation.reservation.new_table",
    "reservation.reservation.customer",
    "reservation.waitlist.customer",
    "reservation.reservation.next_release",
}
#: What only the assistant's card reads before it is shown: no route.
INTERNAL_READS = {
    "reservation.reservation.check",
    "reservation.reservation.check_change",
    "reservation.waitlist.check_convert",
    "reservation.reservation.named",
    "reservation.reservation.find",
    "reservation.waitlist.find",
    "reservation.reservation.table",
    "reservation.reservation.new_table",
    "reservation.reservation.customer",
    "reservation.waitlist.customer",
}
#: The writes the assistant's card checks first by a read of the app (``confirm=Confirm(check=…)``): what they take by the words a
#: person said, found as they will find it.
CHECKED = {
    "reservation.reservation.create": (
        "reservation.reservation.check", "reservation.reservation.customer", "reservation.reservation.table"
    ),
    "reservation.reservation.update": (
        "reservation.reservation.find", "reservation.reservation.new_table", "reservation.reservation.check_change"
    ),
    "reservation.reservation.confirm": "reservation.reservation.named",
    "reservation.reservation.seat": "reservation.reservation.named",
    "reservation.reservation.complete": "reservation.reservation.named",
    "reservation.reservation.cancel": "reservation.reservation.find",
    "reservation.reservation.no_show": "reservation.reservation.named",
    "reservation.reservation.delete": "reservation.reservation.named",
    "reservation.waitlist.create": "reservation.waitlist.customer",
    "reservation.waitlist.update": "reservation.waitlist.find",
    "reservation.waitlist.convert": ("reservation.waitlist.find", "reservation.waitlist.check_convert"),
    "reservation.waitlist.delete": "reservation.waitlist.find",
}


def reservation():
    return apps.get_app_config("reservation")


def test_reservation_is_a_live_app():
    config = reservation()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.reservation"
    assert config.label == "reservation"


def test_reservation_is_a_free_module_of_the_restaurant_group_with_a_registered_icon():
    config = reservation()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.RESTAURANT
    assert config.premium is False
    # The old module's first menu icon, registered in the shell (ION_ICONS); a restaurant table of its
    # own waits in UI-REQUESTS.md.
    assert config.icon == "ion:calendar-outline"
    assert str(config.verbose_name) == "Reservations"


def test_reservation_requires_tables_customers_and_schedules():
    # The table is a table of Tables, the guest a card of Customers, and a booking fits the business's
    # opening hours of Schedules.
    assert reservation().requires == ["table", "customer", "schedule"]


def test_reservation_is_in_the_store_and_in_the_restaurant_template():
    config = reservation()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["restaurant"]
    assert config.listed is True


def test_permissions_are_the_workbook_ones():
    assert list(reservation().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(reservation().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_what_each_role_gets():
    everything = set(PERMISSIONS)
    assert grants_by_role(reservation()) == {
        "hub_owner": everything,
        "hub_admin": everything,
        "hub_manager": everything - ADMIN_ONLY,
        "hub_employee": EMPLOYEE,
        "hub_accountant": set(),
    }


def test_navigation_is_the_three_sections_of_the_old_module_and_the_settings_with_its_icons():
    # Settings opens only to whoever may save them, and so does its tab of the pages.
    entries = reservation().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.icon, entry.path, entry.permission) for entry in entries] == [
        (
            "reservations",
            "Reservations",
            "ion:calendar-outline",
            "/reservation/reservations",
            "reservation.view_reservation",
        ),
        ("waitlist", "Waitlist", "ion:people-outline", "/reservation/waitlist", "reservation.view_waitlistentry"),
        ("availability", "Availability", "ion:time-outline", "/reservation/availability", "reservation.change_timeslot"),
        ("settings", "Settings", "ion:settings-outline", "/reservation/settings", "reservation.manage_settings"),
    ]


#: Done at the door by whoever receives the party (``in_person``): never granted to an automation (FLOW-F12), and
#: still of normal risk, so the assistant seats by voice without a confirmation card.
IN_PERSON = {"reservation.reservation.seat"}
#: The writes whose card says their data in an order of their own (``confirm=Confirm(summary=…)``): for whom, the day and the time.
SUMMARISED = {"reservation.reservation.create", "reservation.waitlist.create"}


def test_seating_is_done_in_person_and_of_normal_risk():
    from live.operations import get

    from live.assistant import risk

    seat = get("reservation.reservation.seat")
    assert seat.confirmation.in_person is True
    assert risk(seat) == "normal"


def test_the_operations_are_the_workbook_ones():
    from live.operations import registry

    assert {name for name in registry if name.startswith("reservation.")} == OPERATIONS


def test_each_write_declares_what_its_card_checks_says_and_asks_in_person():
    from live.operations import registry

    told = {name: op.confirmation for name, op in registry.items() if name.startswith("reservation.")}
    assert {name: confirm.check for name, confirm in told.items() if confirm.check} == CHECKED
    assert {name for name, confirm in told.items() if confirm.in_person} == IN_PERSON
    assert {name for name, confirm in told.items() if confirm.summary} == SUMMARISED


def test_what_only_the_assistants_card_reads_has_no_route():
    from live.operations import registry

    assert not any(registry[name].expose_api for name in INTERNAL_READS)


def test_cancelling_marking_a_no_show_and_deleting_are_high_risk():
    from live.operations import registry

    high = {
        name
        for name, op in registry.items()
        if name.startswith("reservation.")
        and op.kind == "command"
        and op.confirmation.risk == "high"
    }
    assert high == {
        "reservation.reservation.cancel",
        "reservation.reservation.no_show",
        "reservation.reservation.delete",
        "reservation.time_slot.delete",
        "reservation.blocked_date.delete",
        "reservation.waitlist.delete",
    }


def test_every_input_field_says_what_it_is():
    # The assistant reads the JSON Schema of each input: a field without a description is a guess.
    from live.operations import registry

    for name, op in registry.items():
        if not name.startswith("reservation."):
            continue
        for field, info in op.input.model_fields.items():
            assert info.description, f"{name}: {field}"


def test_the_unconfirmed_reservations_are_released_at_a_quarter_of_an_hour_only_once_a_window_ends():
    # RESERVATION-F13: the worker runs it on every hub as the system (cron in UTC), on demand.
    assert reservation().scheduled_tasks == [
        {
            "name": "release_unconfirmed_reservations",
            "operation": "reservation.reservation.release_unconfirmed",
            "cron": "*/15 * * * *",
            "catch_up": "collapse",
            "pending": "reservation.reservation.next_release",
        }
    ]


def test_the_reactions_and_what_tells_the_scheduler_when_it_has_work_are_the_platforms_only():
    from live.operations import get

    for name in ("reservation.customer.reassign", "reservation.customer.erase", "reservation.reservation.next_release"):
        assert get(name).permission == "reservation.system", name
        assert get(name).permission not in reservation().permissions, name
    assert get("reservation.reservation.next_release").expose_api is False


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert reservation().help.videos == {"es": "6-9Ca12M6o0", "en": "WlNYEi3jCjU"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("RESERVATION-F06", "RESERVATION-F23"), "dtI39MRe1gk", "rFYllyUQe2Q"),
    (("RESERVATION-F07",), "WW1mMVh51hM", "o37Ho17tWnI"),
    (("RESERVATION-F08", "RESERVATION-F09", "RESERVATION-F20"), "S8LU9RkaLDc", "Hf2TuSIgJ1Y"),
    (("RESERVATION-F10",), "6azOhfKZCwk", "ISpAS2jfrOc"),
    (("RESERVATION-F14", "RESERVATION-F15"), "j_NWW1dEiYs", "zvNv_-7YbHc"),
    (("RESERVATION-F02",), "AL8cmSYK11k", "ZOUn-FIILR4"),
    (("RESERVATION-F03", "RESERVATION-F04"), "bdFYu4Joc3w", "Frt5bMCp6lo"),
    (("RESERVATION-F01",), "Uh7w8mGy74A", "srqIM-3_ITY"),
    (("RESERVATION-F11", "RESERVATION-F12"), "5WUSBV_1p50", "RKBgX9jyB-k"),
    (("RESERVATION-F16",), "To0s_F1PAQU", "NflhSbp6Uww"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("reservation", language) == help_videos.by_task(TASK_VIDEOS, language)
