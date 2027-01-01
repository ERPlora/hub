"""The printing app declares its module metadata, its menu, its permissions, what each role gets and its hooks of the
Home."""

from pathlib import Path

import pytest
from django.apps import apps
from django.conf import settings
from django.core import checks
from django.utils import translation
from live.live_registry import live_registry
from live.meta import (
    BellCounter,
    Category,
    LiveAppConfig,
    SetupCheck,
    SetupStep,
    module_configs,
    permissions_for_role,
)
from live.operations import registry

from apps.printing import events as E
from base import home
from base.ws_print.presence import presence_operation
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.shell_icons import shell_icon_registry

PERMISSIONS = [
    "printing.view_settings",
    "printing.manage_settings",
    "printing.print",
    "printing.manage_jobs",
]


def config():
    return apps.get_app_config("printing")


def test_it_is_an_installed_live_app():
    assert isinstance(config(), LiveAppConfig)
    assert config().name == "apps.printing"
    assert "apps.printing" in settings.INSTALLED_APPS


def test_it_requires_nothing():
    # Every app that prints calls printing.job.create by name and sends its document composed.
    assert config().requires == []


def test_it_is_a_free_module_of_the_organization_group_with_a_registered_icon():
    assert config().kind == "app"
    assert config() in module_configs()
    assert config().category is Category.ORGANIZATION
    assert config().premium is False
    # `ion:print-outline` is not registered in the shell yet (UI-REQUESTS.md): lucide's receipt stands in.
    assert config().icon == "lucide:receipt"
    icons = shell_icon_registry()
    for icon in [config().icon, *(entry.icon for entry in config().navigation)]:
        name = icon.removeprefix("ion:")
        assert f"'{name}'" in icons, icon


def test_it_is_in_the_store_and_in_both_verticals():
    assert 0 < len(str(config().summary)) <= 120
    assert str(config().description)
    assert config().verticals == ["hair_salon", "restaurant"]
    assert config().listed is True


def test_permissions():
    assert list(config().permissions) == PERMISSIONS


def test_what_each_role_gets():
    configs = [config()]
    assert permissions_for_role(configs, "hub_owner") == frozenset(PERMISSIONS)
    assert permissions_for_role(configs, "hub_admin") == frozenset(PERMISSIONS)
    # The manager sets printers up; the queue's retry and cancel stay with whoever runs the business.
    assert permissions_for_role(configs, "hub_manager") == frozenset(
        {"printing.view_settings", "printing.manage_settings", "printing.print"}
    )
    assert permissions_for_role(configs, "hub_employee") == frozenset({"printing.view_settings", "printing.print"})


def test_the_menu_is_its_three_tabs():
    assert [(nav.id, str(nav.label), nav.icon, nav.path) for nav in config().navigation] == [
        ("printers", "Printers", "lucide:receipt", "/printing/printers"),
        ("devices", "Devices", "lucide:smartphone", "/printing/devices"),
        ("jobs", "Queue", "ion:list-outline", "/printing/jobs"),
        ("settings", "Settings", "ion:settings-outline", "/printing/settings"),
    ]


def test_the_queue_forgets_its_finished_jobs_at_most_once_an_hour_and_only_when_one_is_old_enough():
    # PRINTING-F20: run by the worker as the platform (cron in UTC), never by a person, at the first hour its read says
    # a job ended 30 days ago.
    assert config().scheduled_tasks == [
        {
            "name": "prune",
            "operation": "printing.job.prune",
            "cron": "23 * * * *",
            "catch_up": "collapse",
            "pending": "printing.job.next_prune",
        }
    ]


# The Home's hooks: the step «Set up your printer» and the bell row «Nothing is printing “…”», both Printing's.

#: What changes whether a device set up here reaches an active receipt printer: a device set up, changed or retired,
#: and a printer switched off, on, or to another function or connection. Never a printer just added (no device
#: reaches it yet).
COVERAGE = [E.PRINTER_UPDATED, *E.DEVICE_EVENTS]
#: What changes how many jobs wait that nothing prints: a job queued (a new one, a retry, one back from a device that did
#: not answer or that failed it, one moved off a printer), cancelled, printed (its printer answers again) or left
#: unknown (no longer tried on a printer that does not answer), and what decides who reaches its printer.
UNATTENDED = [
    E.JOB_QUEUED,
    E.JOB_FAILED,
    E.JOB_CANCELLED,
    E.JOB_PRINTED,
    E.JOB_OUTCOME_UNKNOWN,
    E.PRINTER_UPDATED,
    *E.DEVICE_EVENTS,
]
#: What changes how many jobs of a function nobody knows whether they came out: one left unknown, and one printed again,
#: cancelled, confirmed late by its device or forgotten by the prune.
UNKNOWN = [E.JOB_OUTCOME_UNKNOWN, E.JOB_RETRIED, E.JOB_CANCELLED, E.JOB_PRINTED, E.JOB_PRUNED]
#: What changes how many jobs of a function failed for good: one that used its last attempt, and one a person prints
#: again or cancels, or the prune forgets.
FAILED = [E.JOB_FAILED, E.JOB_RETRIED, E.JOB_CANCELLED, E.JOB_PRUNED]


def test_the_homes_step_is_set_up_your_printer_done_once_a_device_prints_the_receipts():
    """Recommended (without a printer the business still sells), done once a device set up here reaches an active
    receipt printer, live or not, for whoever sets printers and devices up, leading to the devices."""
    (step,) = config().setup
    assert isinstance(step, SetupStep)
    assert (
        step.key,
        step.operation,
        dict(step.params),
        list(step.configured_when),
        step.route,
        step.permission,
        step.icon,
        list(step.countries),
        step.order,
        step.required,
    ) == (
        "printer",
        "printing.device.coverage",
        {"usage": "receipt"},
        [SetupCheck(field="configured", truthy=True)],
        "/printing/devices",
        "printing.manage_settings",
        "lucide:receipt",
        [],
        70,
        False,
    )
    assert "configured" in registry[step.operation].output.model_fields
    assert home.setup_steps.level_of(f"printing.{step.key}", step.required) == home.setup_steps.LEVEL_RECOMMENDED


def test_the_step_says_the_old_words_in_the_language_of_whoever_reads_it():
    (step,) = config().setup
    with translation.override("en"):
        english = (str(step.title), str(step.description))
    with translation.override("es"):
        spanish = (str(step.title), str(step.description))
    assert english == (
        "Set up your printer",
        "Register the device that prints your customers' receipts, so the first sale comes out on paper.",
    )
    assert spanish == (
        "Configura la impresora",
        "Da de alta el dispositivo que imprime los tiques de tus clientes, para que la primera venta salga en papel.",
    )


def test_the_step_is_refreshed_on_what_changes_who_prints_the_receipts():
    (step,) = config().setup
    assert list(step.refresh_on) == COVERAGE
    assert set(step.refresh_on) <= set(live_registry.subscribable[step.operation])


FUNCTIONS = [("receipt", "Receipt", "Recibo"), ("kitchen", "Kitchen", "Cocina"), ("bar", "Bar", "Barra"), ("label", "Label", "Etiqueta")]


def counters_of(prefix: str) -> list[BellCounter]:
    return [counter for counter in config().bell if counter.key.startswith(prefix)]


def test_the_bell_has_a_row_per_function_for_nobody_printing_and_for_the_paper_to_check():
    assert [counter.key for counter in config().bell] == [
        *(f"stalled_{usage}" for usage, _english, _spanish in FUNCTIONS),
        *(f"unknown_{usage}" for usage, _english, _spanish in FUNCTIONS),
        "failed_kitchen",
        "failed_bar",
    ]


def test_the_bell_says_which_function_nobody_is_printing_one_row_each():
    """One row per function (the kitchen and the bar are two places to go), named as Printing names them, never by
    their internal key, to everybody with Printing (who stands at the counter can switch the till on), leading to the
    printers' state by function."""
    counters = counters_of("stalled_")
    assert all(isinstance(counter, BellCounter) for counter in counters)
    assert [
        (counter.key, counter.operation, dict(counter.params), counter.route, str(counter.label), counter.icon, counter.permission)
        for counter in counters
    ] == [
        (
            f"stalled_{usage}",
            "printing.device.coverage",
            {"usage": usage},
            "/printing/printers",
            f"Nothing is printing “{english}”",
            "lucide:receipt",
            "printing.view_settings",
        )
        for usage, english, _spanish in FUNCTIONS
    ]
    assert all(list(counter.refresh_on) == UNATTENDED for counter in counters)


def test_the_bell_says_which_function_has_paper_to_check_urgent_for_the_kitchen_and_the_bar():
    """A job nobody knows whether it came out (PRINTING-F14): to everybody with Printing, at once, leading to the queue
    where a person prints it again or cancels it. A kitchen or bar order that never came out is a dish nobody makes."""
    counters = counters_of("unknown_")
    assert [
        (counter.operation, dict(counter.params), counter.route, counter.icon, counter.permission, counter.severity)
        for counter in counters
    ] == [
        (
            "printing.job.count_unknown",
            {"usage": usage},
            "/printing/jobs",
            "lucide:receipt",
            "printing.view_settings",
            "danger" if usage in ("kitchen", "bar") else "warning",
        )
        for usage, _english, _spanish in FUNCTIONS
    ]
    assert all(list(counter.refresh_on) == UNKNOWN for counter in counters)
    assert "count" in registry["printing.job.count_unknown"].output.model_fields
    with translation.override("en"):
        english = [(str(c.label), str(c.title % {"count": 2, "label": "L"}), str(c.body % {"count": 2})) for c in counters]
        action = str(counters[0].action_label)
    with translation.override("es"):
        spanish = [(str(c.label), str(c.title % {"count": 1, "label": "L"}), str(c.body % {"count": 1})) for c in counters]
        accion = str(counters[0].action_label)
    assert english[1] == (
        "Check the paper of “Kitchen”",
        "L: 2 jobs may not have printed",
        "Nobody knows whether they came out: check the printer, then print them again or discard them in the queue.",
    )
    assert spanish[1] == (
        "Revisa el papel de «Cocina»",
        "L: 1 trabajo puede no haber salido",
        "No se sabe si salió: mira la impresora y, en la cola, vuelve a imprimirlo o descártalo.",
    )
    assert [label for label, _title, _body in spanish] == [f"Revisa el papel de «{es}»" for _usage, _en, es in FUNCTIONS]
    assert (action, accion) == ("See the queue", "Ver la cola")


def test_the_bell_says_which_kitchen_or_bar_order_failed_for_good():
    """An order that used its last attempt (the printer stayed off) never comes out by itself: a dish or a drink nobody
    makes. To everybody with Printing, urgent, leading to the queue where a person prints it again or cancels it."""
    counters = counters_of("failed_")
    assert [
        (counter.operation, dict(counter.params), counter.route, counter.icon, counter.permission, counter.severity)
        for counter in counters
    ] == [
        ("printing.job.count_failed", {"usage": usage}, "/printing/jobs", "lucide:receipt", "printing.view_settings", "danger")
        for usage in ("kitchen", "bar")
    ]
    assert all(list(counter.refresh_on) == FAILED for counter in counters)
    assert "count" in registry["printing.job.count_failed"].output.model_fields
    with translation.override("en"):
        english = [(str(c.label), str(c.title % {"count": 2, "label": "L"}), str(c.body % {"count": 2})) for c in counters]
        action = str(counters[0].action_label)
    with translation.override("es"):
        spanish = [(str(c.label), str(c.title % {"count": 1, "label": "L"}), str(c.body % {"count": 1})) for c in counters]
        accion = str(counters[0].action_label)
    assert english == [
        (
            f"Printing failed in “{name}”",
            "L: 2 jobs did not come out",
            "They will not come out by themselves: print them again or discard them in the queue.",
        )
        for name in ("Kitchen", "Bar")
    ]
    assert spanish == [
        (f"Falló la impresión en «{name}»", "L: 1 trabajo no salió", "No saldrá solo: vuelve a imprimirlo o descártalo en la cola.")
        for name in ("Cocina", "Barra")
    ]
    assert (action, accion) == ("See the queue", "Ver la cola")


def test_the_bell_reads_the_clock_every_30_seconds_for_each_function():
    """A job starts counting once it has waited a minute, and a device stops counting 90 s after its last news: the
    number moves with no event, so the bell reads it again every 30 s. An unknown job stays so until somebody acts:
    no clock."""
    assert config().bell_refresh_every == {f"stalled_{usage}": 30 for usage, _english, _spanish in FUNCTIONS}


def test_the_devices_presence_is_printings_own_command_and_base_checks_it_clean():
    """base's /ws/print tells it at a device's hello and every beat (``print_presence``, base.E006), as the device's
    user: an employee's till prints, so it asks printing.print only."""
    assert config().print_presence == "printing.device.seen"
    op = registry["printing.device.seen"]
    assert (op.kind, op.permission, "device" in op.input.model_fields) == ("command", "printing.print", True)
    assert presence_operation() == "printing.device.seen"
    assert "printing.print" in permissions_for_role([config()], "hub_employee")
    assert [message.id for message in checks.run_checks(tags=["base"]) if message.id in ("base.E006", "base.E007")] == []


def test_the_bell_rows_say_the_old_words_in_spanish():
    with translation.override("es"):
        labels = [str(counter.label) for counter in counters_of("stalled_")]
    assert labels == [f"Nadie está imprimiendo «{spanish}»" for _usage, _english, spanish in FUNCTIONS]


def test_the_hooks_query_is_re_run_on_their_events_and_their_icon_is_registered():
    (step,) = config().setup
    assert live_registry.is_subscribable("printing.device.coverage")
    assert set(UNATTENDED) <= set(live_registry.subscribable["printing.device.coverage"])
    icons = shell_icon_registry()
    assert all(f"'{icon.removeprefix('ion:')}'" in icons for icon in {step.icon, *(counter.icon for counter in config().bell)})


def test_printing_brings_no_panels_to_the_home():
    assert config().widgets == []


def test_its_card_of_system_is_your_printer_for_everybody_with_printing_and_base_checks_it_clean():
    """hub#683: System › «Usage and plan» has «Your printer» while Printing is on, painted by the app's own component;
    every role sees Printing, so every role sees the card (base.E015 checks the declaration)."""
    assert config().system_cards == [
        {"key": "printer", "component": "SystemPrinterCard", "permission": "printing.view_settings"}
    ]
    assert (Path(config().path) / "frontend" / "components" / "SystemPrinterCard.vue").is_file()
    assert all(
        "printing.view_settings" in permissions_for_role([config()], role)
        for role in ("hub_owner", "hub_admin", "hub_manager", "hub_employee")
    )
    assert home.system_cards.system_card_errors([config()]) == []
    assert [message.id for message in checks.run_checks(tags=["base"]) if message.id == "base.E015"] == []


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert config().help.videos == {"es": "uW6aQbBMWZY", "en": "L7PsjxqO-x0"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("PRINTING-F03",), "dyI_PmIvzTI", "ULjehZ6kAd4"),
    (("PRINTING-F04",), "9W6PHb_rz_w", "2B56aOPDrs0"),
    (("PRINTING-F06",), "RpcOHsdMT0M", "7ljnN72MdDE"),
    (("PRINTING-F14",), "OLntimP0iLo", "FFGQX3i87TY"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("printing", language) == help_videos.by_task(TASK_VIDEOS, language)


def test_what_reached_the_printer_is_said_in_words_on_the_assistants_card():
    """``delivery`` of printing.job.fail is no field of a model: the app names its values (``choices``)."""
    with translation.override("es"):
        labels = {value: str(label) for value, label in config().choices["delivery"]}
    assert labels == {"not_sent": "No llegó nada a la impresora", "unknown": "Llegó una parte a la impresora"}
