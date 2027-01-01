"""The verifactu app declares its module metadata, its menu, its permissions, what each role gets, its scheduled
task, its hooks of the Home, its help and, for the assistant, every operation and every input field."""

from itertools import product
from pathlib import Path

import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from live.operations import INTERNAL, Hidden
from live.meta import (
    Category,
    LiveAppConfig,
    Nav,
    SetupCheck,
    SetupStep,
    Widget,
    module_configs,
    permissions_for_role,
)

from apps.verifactu import erplora_route
from apps.verifactu import events as E
from base import home
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.shell_icons import shell_icon_registry

PERMISSIONS = [
    "verifactu.view_record",
    "verifactu.add_record",
    "verifactu.transmit_record",
    "verifactu.correct_record",
    "verifactu.configure",
]


#: What the Home's step may say, with ERPlora's route open to the business, with it closed and on ERPlora's own hub.
DESCRIPTIONS = (
    erplora_route.STEP_AUTHORISATION_OR_CERTIFICATE,
    erplora_route.STEP_CERTIFICATE,
    erplora_route.STEP_OWN_RECORDS,
)


def verifactu():
    return apps.get_app_config("verifactu")


def test_verifactu_is_an_installed_live_app():
    config = verifactu()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.verifactu"
    assert config.label == "verifactu"
    assert "apps.verifactu" in settings.INSTALLED_APPS


def test_it_requires_invoicing_alone():
    # A record is born from an issued invoice, read from its row by a foreign key.
    assert verifactu().requires == ["invoice"]


def test_verifactu_is_a_free_module_of_the_sales_group_in_no_template():
    config = verifactu()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.SALES
    assert config.premium is False
    # The old module's shield, registered in the shell (packages/ui/src/shell/icons.ts).
    assert config.icon == "ion:shield-checkmark-outline"
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    # Its owner turns it on, never a template: it lists no vertical.
    assert config.verticals == []
    assert config.listed is True


def test_permissions():
    assert list(verifactu().permissions) == PERMISSIONS


def test_roles():
    config = verifactu()
    assert set(config.role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
        "hub_accountant",
    }
    for role in ("hub_owner", "hub_admin"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    # The manager and the employee watch and push the queue; correcting, cancelling and configuring are the owner's.
    # Recording an issued invoice is what Invoicing asks with the issuer's session.
    for role in ("hub_manager", "hub_employee"):
        assert permissions_for_role([config], role) == {
            "verifactu.view_record",
            "verifactu.add_record",
            "verifactu.transmit_record",
        }, role
    # The accountancy firm only reads the records: it neither records, sends nor corrects any.
    assert permissions_for_role([config], "hub_accountant") == {"verifactu.view_record"}


def test_navigation_is_the_six_tabs_of_the_old_module_with_registered_icons():
    entries = verifactu().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.path, entry.icon) for entry in entries
    ] == [
        ("records", "Records", "/verifactu/records", "ion:list-outline"),
        ("contingency", "Contingency", "/verifactu/contingency", "ion:warning-outline"),
        ("events", "Events", "/verifactu/events", "ion:time-outline"),
        ("recovery", "Recovery", "/verifactu/recovery", "ion:shield-checkmark-outline"),
        ("config", "Configuration", "/verifactu/config", "ion:key-outline"),
        ("settings", "Settings", "/verifactu/settings", "ion:settings-outline"),
    ]


def test_the_worker_sends_the_queue_at_most_every_minute_while_it_has_something_to_send():
    # Declared in the AppConfig for the worker, which runs it as the system; collapsed on catch-up; on demand.
    assert verifactu().scheduled_tasks == [
        {
            "name": "process_queue",
            "operation": "verifactu.contingency.process",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "verifactu.contingency.next_pass",
        },
    ]


OPERATIONS = {
    "verifactu.config.get",
    # What going live refuses, read before the assistant's card of going live (hub#2200).
    "verifactu.config.check_go_live",
    "verifactu.record.list",
    "verifactu.record.get",
    "verifactu.record.by_invoice",
    # The record a write takes by its invoice's number, and the invoice to seal by its number, read before its card.
    "verifactu.record.find",
    "verifactu.record.invoice",
    "verifactu.contingency.list",
    "verifactu.event.list",
    "verifactu.stats.compliance_summary",
    "verifactu.stats.records_by_status",
    "verifactu.stats.contingency_summary",
    "verifactu.stats.events_recent",
    "verifactu.aeat_record.list",
    "verifactu.chain.status",
    "verifactu.diagnostic.last",
    "verifactu.record.create",
    "verifactu.record.correct",
    "verifactu.record.cancel",
    "verifactu.record.transmit",
    "verifactu.record.reconcile",
    "verifactu.contingency.process",
    "verifactu.contingency.retry",
    "verifactu.contingency.next_pass",
    "verifactu.sending.claim",
    "verifactu.sending.record",
    "verifactu.chain.validate",
    "verifactu.aeat.query",
    "verifactu.chain.recover_from_aeat",
    "verifactu.chain.recover_manual",
    "verifactu.diagnostic.run",
    "verifactu.test_invoice.create",
    "verifactu.config.go_live",
    "verifactu.config.back_to_testing",
    "verifactu.certificate.upload",
    "verifactu.certificate.remove",
    "verifactu.config.sync",
    "verifactu.config.follow_deployment",
    "verifactu.representation.submit",
    "verifactu.representation.record",
    "verifactu.representation.model",
}
#: High risk: sending to the AEAT, the queue, correcting and cancelling, the chain's recovery and the configuration.
#: What is no assistant tool: the reads before a card, and the two halves of a sending of the platform's.
INTERNAL_ONES = {
    "verifactu.config.check_go_live",
    "verifactu.record.find",
    "verifactu.record.invoice",
    "verifactu.sending.claim",
    "verifactu.sending.record",
}
#: What only the platform runs, kept from the assistant with its reason: keeping what ERPlora answered to an
#: authorisation, which no automation may claim on its own.
HIDDEN = {
    "verifactu.representation.record": Hidden(reason="system", risk="high"),
    # The business's own certificate: a person removes it in Configuration, never the assistant.
    "verifactu.certificate.remove": Hidden(reason="secret", risk="high"),
}
HIGH = {
    "verifactu.record.correct",
    "verifactu.record.cancel",
    "verifactu.record.transmit",
    "verifactu.record.reconcile",
    "verifactu.contingency.process",
    "verifactu.contingency.retry",
    "verifactu.aeat.query",
    "verifactu.chain.recover_from_aeat",
    "verifactu.chain.recover_manual",
    "verifactu.test_invoice.create",
    "verifactu.config.go_live",
    "verifactu.config.back_to_testing",
    "verifactu.certificate.upload",
    "verifactu.certificate.remove",
    "verifactu.config.sync",
    "verifactu.config.follow_deployment",
    "verifactu.representation.submit",
}


def test_every_operation_is_described_for_the_assistant():
    from live.operations import registry

    ops = {name: op for name, op in registry.items() if name.startswith("verifactu.")}
    assert set(ops) == OPERATIONS
    assert {name for name, op in ops.items() if op.ai is INTERNAL} == INTERNAL_ONES
    assert {name: op.ai for name, op in ops.items() if isinstance(op.ai, Hidden)} == HIDDEN
    for name, op in ops.items():
        if name in INTERNAL_ONES or name in HIDDEN:
            continue
        assert isinstance(op.ai, dict) and str(op.ai.get("description", "")).strip(), (
            name
        )
        if op.kind == "command":
            assert op.ai.get("risk") == ("high" if name in HIGH else "normal"), name
        else:
            assert "risk" not in op.ai, name


def test_every_input_field_says_what_it_is():
    from live.operations import registry

    for name, op in registry.items():
        if name.startswith("verifactu."):
            for field_name, field in op.input.model_fields.items():
                assert (field.description or "").strip(), f"{name}.{field_name}"


def test_the_system_alone_receives_the_accounts_photo():
    from live.operations import registry

    assert registry["verifactu.config.sync"].permission == "verifactu.sync_config"
    assert "verifactu.sync_config" not in verifactu().permissions


# The Home's hooks: the setup step and the panels, on the ways a business reaches the AEAT.


def test_the_homes_step_is_the_old_set_up_verifactu_on_the_way_to_production():
    """«Set up VeriFactu»: done once the chosen way could carry the records to the AEAT of production (ERPlora's with
    the signed authorisation approved, or the business's own valid certificate), read from the configuration's own
    query; whoever configures VeriFactu sets it up in Configuration. Only a business in Spain is asked."""
    (step,) = verifactu().setup
    assert isinstance(step, SetupStep)
    assert (
        step.key,
        step.operation,
        list(step.configured_when),
        dict(step.params),
        step.route,
        step.permission,
        step.icon,
        list(step.countries),
        step.order,
    ) == (
        "sending_route",
        "verifactu.config.get",
        [SetupCheck(field="route_ready_for_production", truthy=True)],
        {},
        "/verifactu/config",
        "verifactu.configure",
        "ion:shield-checkmark-outline",
        ["ES"],
        None,
    )
    assert "route_ready_for_production" in registry_output("verifactu.config.get")


def registry_output(name: str) -> set[str]:
    from live.operations import registry

    return set(registry[name].output.model_fields)


def test_the_step_is_important_in_testing_and_its_text_never_says_it_stops_the_sale():
    """The step never says «Necesario para vender» while the till sells without it. Testing files without the step,
    so there it is functional («Important»); base's legal level («Needed to invoice») is only where the hub files in
    production, which refuses the sale without it. Its text names what it is for, not a wall, in both, with ERPlora's
    route open or closed."""
    (step,) = verifactu().setup
    key = f"verifactu.{step.key}"
    assert step.required is True
    assert home.setup_steps.level_of(key, step.required, {"environment": "testing"}) == home.setup_steps.LEVEL_FUNCTIONAL
    assert home.setup_steps.level_of(key, step.required, {"environment": "production"}) == home.setup_steps.LEVEL_LEGAL
    for language, description in product(("en", "es"), DESCRIPTIONS):
        with translation.override(language):
            text = f"{step.title} {description}".lower()
        for wall in ("sell", "vender", "invoice", "facturar"):
            assert f"to {wall}" not in text and f"para {wall}" not in text, (language, wall)


def test_the_step_speaks_the_language_of_whoever_reads_it():
    """The step is in the reader's language: the Spanish reader keeps the title they already knew («Configura
    VeriFactu»), and each description it may say has its Spanish. Which one a business reads, and its words, is
    ``test_integration_home``'s: it depends on whether ERPlora's route is open to that business."""
    (step,) = verifactu().setup
    with translation.override("en"):
        english = [str(text) for text in (step.title, *DESCRIPTIONS)]
    with translation.override("es"):
        spanish = [str(text) for text in (step.title, *DESCRIPTIONS)]
    assert (english[0], spanish[0]) == ("Set up VeriFactu", "Configura VeriFactu")
    assert all(theirs != ours for theirs, ours in zip(english[1:], spanish[1:], strict=True))


def test_the_step_is_refreshed_when_the_configuration_changes():
    # A route chosen, a certificate uploaded or removed and the account's photo all say verifactu.config.changed.
    (step,) = verifactu().setup
    assert list(step.refresh_on) == [E.CONFIG_CHANGED]
    assert E.CONFIG_CHANGED in live_registry.subscribable[step.operation]


PANELS = ["pending", "contingency", "by_status", "events"]


def test_the_homes_panels_are_the_old_modules_four():
    """What is not in the AEAT yet on by default, the contingency queue, the records by status and the latest AEAT
    events to turn on, each on the query of the old one; the events in a component of the app, which names each
    event's type in the reader's language, never its code."""
    panels = verifactu().widgets
    assert all(isinstance(panel, Widget) for panel in panels)
    with translation.override("en"):  # the label is a lazy translation
        assert [
            (
                panel.key,
                panel.kind,
                panel.component,
                panel.operation,
                panel.size,
                panel.default,
                panel.permission,
                dict(panel.params),
                dict(panel.map),
                dict(panel.options),
            )
            for panel in panels
        ] == [
            (
                "pending",
                "kpi",
                None,
                "verifactu.stats.compliance_summary",
                "sm",
                True,
                "verifactu.view_record",
                {},
                {"value": "not_in_aeat_count"},
                {"format": "number"},
            ),
            (
                "contingency",
                "stat",
                None,
                "verifactu.stats.contingency_summary",
                "sm",
                False,
                "verifactu.view_record",
                {},
                {"value": "queued_count", "severity": "severity"},
                # Under its figure, what it counts, as the old one.
                {"format": "number", "label": "In contingency queue"},
            ),
            (
                "by_status",
                "bar-list",
                None,
                "verifactu.stats.records_by_status",
                "md",
                False,
                "verifactu.view_record",
                {},
                {"label": "label", "value": "total"},
                {"valueFormat": "number"},
            ),
            (
                "events",
                None,
                "RecentEventsPanel",
                None,
                "md",
                False,
                "verifactu.view_record",
                {},
                {},
                {},
            ),
        ]
    # Every business: the old panels named every sector. Grouped under the app's own name in «Customize panel».
    assert all(not panel.verticals and not panel.category for panel in panels)
    component = Path(verifactu().path) / "frontend" / "components" / "RecentEventsPanel.vue"
    assert component.is_file()


def test_the_panels_are_titled_in_english_and_in_spanish_as_the_old_ones():
    with translation.override("en"):
        english = [str(panel.title) for panel in verifactu().widgets]
    with translation.override("es"):
        spanish = [str(panel.title) for panel in verifactu().widgets]
    assert english == [
        "VeriFactu pending",
        "Contingency queue",
        "Records by status",
        "Recent AEAT events",
    ]
    assert spanish == [
        "Pendientes VeriFactu",
        "Cola de contingencia",
        "Registros por estado",
        "Eventos AEAT recientes",
    ]


def test_each_panel_is_refreshed_by_the_events_that_re_run_its_query():
    panels = {panel.key: panel for panel in verifactu().widgets}
    assert list(panels) == PANELS
    assert {key: list(panel.refresh_on) for key, panel in panels.items()} == {
        "pending": E.RECORD_EVENTS,
        "contingency": E.RECORD_EVENTS,
        "by_status": E.RECORD_EVENTS,
        "events": E.ALL,
    }
    for key, panel in panels.items():
        operation = panel.operation or "verifactu.stats.events_recent"
        assert live_registry.is_subscribable(operation), key
        assert set(panel.refresh_on) == set(live_registry.subscribable[operation]), key


def test_the_hooks_icons_are_registered_in_the_shell():
    # Registered icons only (an unregistered one paints nothing): the old `shield-checkmark-outline` is registered;
    # `stats-chart-outline` waits in UI-REQUESTS.md.
    (step,) = verifactu().setup
    icons = [step.icon, *(panel.icon for panel in verifactu().widgets)]
    assert icons == [
        "ion:shield-checkmark-outline",
        "ion:shield-checkmark-outline",
        "ion:warning-outline",
        "ion:list-outline",
        "ion:time-outline",
    ]
    shell = shell_icon_registry()
    for icon in icons:
        name = icon.removeprefix("ion:")
        assert f"'{name}'" in shell, icon


def test_verifactu_has_no_bell_counters():
    # The old module declared none (its module.json has no `bell`).
    assert verifactu().bell == []


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert verifactu().help.videos == {"es": "IEA59fmb9Oc", "en": "dqtgpVRP34k"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("VERIFACTU-F17",), "DolfhjqSg-0", "qJ7C9MuQCjE"),
    (("VERIFACTU-F16",), "9nKulUelKG4", "Mr25smTLpg4"),
    (("VERIFACTU-F04", "VERIFACTU-F12"), "gTZgE4yoLAI", "Wcwtfc4F3iE"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("verifactu", language) == help_videos.by_task(TASK_VIDEOS, language)


def test_its_help_declares_each_task_video_in_spanish_and_in_english_and_nothing_else():
    assert verifactu().help.flow_videos == {
        flow: {"es": [spanish], "en": [english]} for flows, spanish, english in TASK_VIDEOS for flow in flows
    }
