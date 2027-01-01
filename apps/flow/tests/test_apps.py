"""The flow app declares its module metadata, its menu entry, its permissions, what each role gets, its
scheduled tasks, the assistant's contract of every operation (``ai`` and described input fields) and its help window."""


import pytest
from django.apps import apps
from django.utils import translation
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role
from live.operations import INTERNAL, Hidden, registry

from apps.flow import assistant_card
from base import assistant
from base.queries import app_help
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = ["flow.view", "flow.manage", "flow.answer", "flow.answer_manager"]
QUERIES = {
    "flow.operation.get",
    "flow.event.get",
    "flow.flow.list",
    "flow.flow.detail",
    "flow.flow.status",
    "flow.flow.test",
    "flow.run.list",
    "flow.run.get",
    "flow.draft.list",
    "flow.draft.get",
    "flow.catalog.read",
    "flow.event.sample",
    "flow.secret.list",
    "flow.question.list",
    "flow.question.get",
    "flow.question.count_pending",
    "flow.question.notices",
    "flow.recipe.list",
    "flow.recipe.get",
    "flow.recipe.automation",
    "flow.flow.check",
    "flow.schedule.next_fire",
    "flow.run.next_resume",
    "flow.question.next_expiry",
    "flow.run.next_prune",
}
COMMANDS = {
    "flow.flow.create",
    "flow.flow.update",
    "flow.flow.set_enabled",
    "flow.flow.duplicate",
    "flow.flow.delete",
    "flow.flow.grant",
    "flow.flow.run",
    "flow.draft.propose",
    "flow.draft.dismiss",
    "flow.run.react",
    "flow.customer.erase",
    "flow.schedule.fire_due",
    "flow.run.resume_due",
    "flow.run.prune",
    "flow.run.retry",
    "flow.secret.set",
    "flow.secret.delete",
    "flow.run.call",
    "flow.run.claim_call",
    "flow.run.record_call",
    "flow.run.claim_assistant",
    "flow.run.assistant_round",
    "flow.run.record_assistant",
    "flow.question.answer",
    "flow.question.expire_due",
    "flow.recipe.enable",
    "flow.recipe.disable",
    "flow.recipe.restore",
    "flow.recipe.repair",
}
# What the assistant confirms before running: turning on or off, granting, running by hand or resuming
# a failed run, deleting, a secret, and answering a question a person was asked (FLOW-F29).
HIGH_RISK = {
    "flow.flow.set_enabled",
    "flow.flow.grant",
    "flow.flow.run",
    "flow.run.retry",
    "flow.flow.delete",
    "flow.secret.set",
    "flow.secret.delete",
    "flow.question.answer",
    "flow.recipe.enable",
    "flow.recipe.disable",
    "flow.recipe.restore",
}
# Run only by the platform: the reactions (to every event, to a run parked on a call and to an erased
# card), the scheduled tasks and the reads that tell the scheduler when they have work.
SYSTEM = {
    "flow.run.react",
    "flow.customer.erase",
    "flow.run.call",
    "flow.schedule.fire_due",
    "flow.run.resume_due",
    "flow.run.prune",
    "flow.run.claim_call",
    "flow.run.record_call",
    "flow.run.claim_assistant",
    "flow.run.assistant_round",
    "flow.run.record_assistant",
    "flow.question.expire_due",
    "flow.schedule.next_fire",
    "flow.run.next_resume",
    "flow.question.next_expiry",
    "flow.run.next_prune",
}
# Only the assistant's card reads them, a grant's for its permissions and a new automation's for what starts it, a create's or a change's to check its calls
# first, a ready-made automation's to name it and say what it does and may do, and the automation built from one, which
# turning it off, restoring it and repairing it act on: no route, API key or assistant tool.
CARD_ONLY = {"flow.operation.get", "flow.event.get", "flow.flow.check", "flow.recipe.get", "flow.recipe.automation"}

# The bell's count and the device's notices of what waits for the person's answer (FLOW-F40): neither a route nor a tool.
NOTICE_ONLY = {"flow.question.count_pending", "flow.question.notices"}


def flow_app():
    return apps.get_app_config("flow")


@pytest.fixture
def flow_operations():
    from apps.flow import queries, services  # noqa: F401  (importing them registers the operations)

    return {name: op for name, op in registry.items() if op.app_label == "flow"}


def test_flow_is_a_live_app_that_requires_only_the_agent():
    config = flow_app()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.flow"
    assert config.label == "flow"
    # Actions and reads of other apps are called by their name, never by their models (WORKBOOK).
    assert config.requires == ["agent"]


def test_flow_is_a_free_module_of_the_organization_group():
    config = flow_app()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.ORGANIZATION
    assert config.premium is False
    # Registered in the shell (ION_ICONS); the old `git-branch` waits in UI-REQUESTS.md.
    assert config.icon == "ion:sync-outline"
    assert str(config.verbose_name) == "Automations"


def test_flow_has_the_store_metadata_and_belongs_to_both_verticals():
    config = flow_app()
    assert 0 < len(str(config.summary)) <= 120
    assert "\n" not in str(config.summary)
    assert str(config.description)
    assert config.verticals == ["hair_salon", "restaurant"]
    assert config.listed is True


def test_permissions():
    assert list(flow_app().permissions) == PERMISSIONS


def test_only_the_owner_and_the_admin_get_it_the_others_only_answer_what_they_are_asked():
    config = flow_app()
    assert set(config.role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }
    for role in ("hub_owner", "hub_admin"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    # FLOW-F29: a manager answers what is asked of managers and of employees; an employee, of employees.
    assert permissions_for_role([config], "hub_manager") == {"flow.answer", "flow.answer_manager"}
    assert permissions_for_role([config], "hub_employee") == {"flow.answer"}


def test_navigation_is_the_one_entry_of_the_old_module():
    entries = flow_app().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.icon, entry.path) for entry in entries
    ] == [
        ("automations", "Automations", "ion:sync-outline", "/flow/automations"),
    ]


def test_the_scheduled_tasks_run_as_the_platform_on_demand():
    # FLOW-F22, F23 and F30: in the minute their read says something is due, never while nothing is; FLOW-F16: the
    # history's prune, in the hour it is.
    assert flow_app().scheduled_tasks == [
        {
            "name": "fire_due",
            "operation": "flow.schedule.fire_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "flow.schedule.next_fire",
        },
        {
            "name": "resume_due",
            "operation": "flow.run.resume_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "flow.run.next_resume",
        },
        {
            "name": "prune",
            "operation": "flow.run.prune",
            "cron": "17 * * * *",
            "catch_up": "collapse",
            "pending": "flow.run.next_prune",
        },
        # FLOW-F30: the questions nobody answered in time.
        {
            "name": "expire_questions",
            "operation": "flow.question.expire_due",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "flow.question.next_expiry",
        },
    ]


# The operations and the assistant's contract


#: The writes whose card says in words, not by the codes of its definition, when the automation starts and, for a
#: draft or a new one, its steps (hub#2300).
SAID_IN_WORDS = {"flow.draft.propose", "flow.flow.create", "flow.flow.update"}
#: The writes whose card says each step they send as the editor does (``ai={"items": …}``).
STEPS_SAID = {"flow.flow.create", "flow.flow.update"}
#: What each write checks before the assistant's card, in order: the automation or the ready-made one said in words, as
#: the write will find it (several fit, or none, and the model asks which one), and the calls of the steps it sends (a
#: key told in the chat is never written in a step).
CHECKED = {
    "flow.flow.create": "flow.flow.check",
    "flow.flow.update": ("flow.flow.detail", "flow.flow.check"),
    "flow.flow.set_enabled": "flow.flow.detail",
    "flow.flow.duplicate": "flow.flow.detail",
    "flow.flow.delete": "flow.flow.detail",
    "flow.flow.grant": "flow.flow.detail",
    "flow.flow.run": "flow.flow.detail",
    "flow.recipe.enable": "flow.recipe.get",
    "flow.recipe.disable": "flow.recipe.automation",
    "flow.recipe.restore": ("flow.recipe.get", "flow.recipe.automation"),
    "flow.recipe.repair": ("flow.recipe.get", "flow.recipe.automation"),
}
#: The write whose card says what it will do (its ``preview``) and that does what its name does not say (``does``):
#: turning a ready-made automation on builds it the first time.
TURNING_A_RECIPE_ON = "flow.recipe.enable"


def test_the_operations_of_the_app(flow_operations):
    assert {
        name for name, op in flow_operations.items() if op.kind == "query"
    } == QUERIES
    assert {
        name for name, op in flow_operations.items() if op.kind == "command"
    } == COMMANDS


def declared_for_the_assistant(name: str, op) -> set[str]:
    """The keys the ``ai=`` of the tool or engine operation ``name`` declares, checking the ones with a fixed value."""
    expected = {"description", "risk"} if op.kind == "command" else {"description"}
    if assistant.tools.is_tool(op):  # what a person says to ask for it (hub#1106); the engine's are no tool
        expected |= {"asks"}
    if name in SAID_IN_WORDS:
        expected |= {"summary"}
    if name in STEPS_SAID:
        expected |= {"items"}
        assert op.ai["items"] == {"steps": assistant_card.steps}, name
    if name in CHECKED:
        expected |= {"check"}
        assert op.ai["check"] == CHECKED[name], name
    if name == TURNING_A_RECIPE_ON:
        expected |= {"preview", "does"}
        assert op.ai["preview"]["operation"] == "flow.recipe.get", name
        assert op.ai["does"] == ("create",), name
    return expected


#: What a person does on its screen and the assistant never does, with why.
HIDDEN = {"flow.secret.delete": Hidden(reason="secret", risk="high")}


def test_every_operation_tells_the_assistant_what_it_does(flow_operations):
    for name, op in flow_operations.items():
        if name in CARD_ONLY | NOTICE_ONLY:
            assert op.ai is INTERNAL and op.expose_api is False, name
            continue
        if name in HIDDEN:
            assert op.ai == HIDDEN[name], name
            continue
        assert isinstance(op.ai, dict), name
        assert str(op.ai.get("description", "")).strip(), name
        assert set(op.ai) == declared_for_the_assistant(name, op), name
        if op.kind == "command":
            assert op.ai["risk"] in {"normal", "high"}, name


def test_the_high_risk_commands(flow_operations):
    declared = {name: op.ai.get("risk") if isinstance(op.ai, dict) else getattr(op.ai, "risk", None) for name, op in flow_operations.items()}
    assert {name for name, risk in declared.items() if risk == "high"} == HIGH_RISK


def test_every_input_field_is_described_for_the_assistant(flow_operations):
    missing = [
        f"{op.name}: {field_name}"
        for op in flow_operations.values()
        for field_name, field in op.input.model_fields.items()
        if not (field.description or "").strip()
    ]
    assert missing == []


def test_the_engine_is_run_only_by_the_platform(flow_operations):
    # No role holds the system permission: no person and no API key reaches the engine.
    for name in SYSTEM:
        assert flow_operations[name].permission == "flow.system", name
    assert "flow.system" not in flow_app().permissions


def test_people_need_view_to_read_and_manage_to_change(flow_operations):
    for name, op in flow_operations.items():
        if name in SYSTEM:
            continue
        if name in {"flow.question.list", "flow.question.get", "flow.question.answer"} | NOTICE_ONLY:
            # FLOW-F29: whoever may answer something; each question then asks for its own role.
            assert op.permission == "flow.answer", name
        elif name in {"flow.flow.test", "flow.event.sample", "flow.secret.list", "flow.flow.check"}:
            # They read the outbox's payloads as they came or the secrets' names, or check a write of who manages.
            assert op.permission == "flow.manage", name
        elif op.kind == "query":
            assert op.permission == "flow.view", name
        else:
            assert op.permission == "flow.manage", name


def test_the_store_card_says_what_it_does_today():
    # FLOW-F21 (an automation starts on its own when something happens in the business) and FLOW-F17 (the
    # assistant drafts one) are done: the store's card says so and promises nothing for «a later version».
    config = flow_app()
    expected = {
        "en": ("when something happens", "later version", "assistant"),
        "es": ("cuando pasa algo", "versión posterior", "asistente"),
    }
    for language, (happens, later, assistant) in expected.items():
        with translation.override(language):
            summary, description = str(config.summary).lower(), str(config.description).lower()
        assert later not in description and later not in summary, description
        assert happens in description, description
        assert happens in summary, summary
        assert assistant in description, description


def test_its_help_window_has_no_tour_yet():
    assert flow_app().help.videos == {}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("FLOW-F11", "FLOW-F25"), "nsf883pzXH8", "69FcCkAcanY"),
    (("FLOW-F13",), "k-whftpZ9jo", "PeHMnFjK6xM"),
    (("FLOW-F15", "FLOW-F16"), "01L8dfo7kt8", "Hvd4w9HTfEs"),
    (("FLOW-F12",), "sadTUoif9WM", "bnK30N45oRM"),
    (("FLOW-F35",), "DGub4fEPBzE", "XOpfDSEqGQg"),
    (("FLOW-F04",), "KdyrsnAob04", "tiQFY0PelRI"),
    (("FLOW-F33", "FLOW-F03", "FLOW-F34"), "hS1JnwqhazQ", "rgUpHImGgqo"),
    (("FLOW-F06", "FLOW-F07"), "kQOTaBEa8RA", "1S10qfeVOsU"),
    (("FLOW-F29",), "2p5vlYMyigE", "lwZwDu24gjc"),
    (("FLOW-F09", "FLOW-F10", "FLOW-F14"), "lBF8f3kE-RI", "VV7E694ofOg"),
    (("FLOW-F24", "FLOW-F16"), "FWKrFLyO27Q", "AO3r6TmVNvM"),
    (("FLOW-F08",), "nA4uhWRGg8k", "Pe0hL47mrTU"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("flow", language) == help_videos.by_task(TASK_VIDEOS, language)


@pytest.mark.parametrize("language", ["es", "en"])
def test_its_help_teaches_every_task_done_on_its_screens_and_only_leaves_out_the_assistant_s_and_the_platform_s(
    language,
):
    # The editor and the guide open from the Automations tab and are windows of it: what is done there is published in
    # that tab. Only what the assistant, another app or the platform does on its own stays out of the window.
    served, read = app_help.help_of(flow_app(), language)
    assert served == language
    assert {flow.screens for flow in read.flows} == {("automations",)}
    assert {"FLOW-F08", "FLOW-F09", "FLOW-F16", "FLOW-F37"} <= {flow.id for flow in read.flows}
    assert sorted(draft.id for draft in read.unpublished) == [
        "FLOW-F17", "FLOW-F20", "FLOW-F21", "FLOW-F22", "FLOW-F23", "FLOW-F30", "FLOW-F38", "FLOW-F39"
    ]
