"""The payment app declares its module metadata, its menu, its permissions and what each role gets."""

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role

from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = [
    "payment.view_payment",
    "payment.add_payment",
    "payment.approve_payment",
]

COMMANDS = {
    "payment.method.create",
    "payment.method.update",
    "payment.method.deactivate",
    "payment.method.activate",
    "payment.payment.create",
    "payment.payment.approve",
    "payment.payment.mark_sent",
    "payment.payment.mark_completed",
    "payment.payment.cancel",
}
QUERIES = {
    "payment.payment.list",
    "payment.payment.get",
    "payment.method.list",
    "payment.method.get",
}
#: Approving, sending, completing and cancelling move a payment along: the assistant asks first.
HIGH_RISK = {
    "payment.payment.approve",
    "payment.payment.mark_sent",
    "payment.payment.mark_completed",
    "payment.payment.cancel",
}
#: Recording a payment puts first on its card whom it pays, the invoice and how much (hub#2292).
WITH_A_SUMMARY = {"payment.payment.create"}
#: The reads that only check what a write names before its card: no tool, no route.
CARD_ONLY = {"payment.payment.check", "payment.payment.find"}
#: The read each write checks the method or the payment it names with, before its card (hub#2290, hub#3364).
CHECKS = {
    **dict.fromkeys(
        ("payment.method.update", "payment.method.deactivate", "payment.method.activate"), "payment.method.get"
    ),
    "payment.payment.create": "payment.payment.check",
    **dict.fromkeys(
        ("payment.payment.approve", "payment.payment.mark_sent", "payment.payment.mark_completed", "payment.payment.cancel"),
        "payment.payment.find",
    ),
}


def payment():
    return apps.get_app_config("payment")


def test_payment_is_a_live_app():
    config = payment()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.payment"
    assert config.label == "payment"


def test_payment_is_a_free_module_of_the_sales_group_with_a_registered_icon():
    config = payment()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.SALES
    assert config.premium is False
    # The old module's paper plane (`send`), registered in the shell as lucide:send.
    assert config.icon == "lucide:send"
    assert str(config.verbose_name) == "Payments"


def test_payment_requires_nothing():
    # Outgoing payments have nothing to do with the till's tenders (WORKBOOK «Decisión»).
    assert payment().requires == []


def test_payment_is_in_the_store_but_in_no_template():
    # The old catalogue retired it from the MVP: a business turns it on from the store; no vertical
    # brings it at sign-up (WORKBOOK «Antes de empezar»).
    config = payment()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == []
    assert config.listed is True


def test_permissions_are_the_workbook_ones():
    assert list(payment().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(payment().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_what_each_role_gets():
    config = payment()
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    assert permissions_for_role([config], "hub_employee") == {"payment.view_payment"}


def test_navigation_is_payments_and_methods_with_registered_icons():
    entries = payment().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.icon, entry.path) for entry in entries
    ] == [
        ("payments", "Payments", "lucide:send", "/payment/payments"),
        ("methods", "Methods", "ion:wallet-outline", "/payment/methods"),
    ]


def test_every_operation_is_a_tool_of_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: every operation
    # says what it does, its risk and what a person types to ask for it (its asks, live.E020: payment
    # is listed in LIVE_ASSISTANT_ASKS_REQUIRED, hub#1090).
    from live.operations import INTERNAL, MIN_ASKS, registry

    operations = {
        name: op for name, op in registry.items() if name.startswith("payment.")
    }
    assert set(operations) == COMMANDS | QUERIES | CARD_ONLY
    for name, op in operations.items():
        assert op.kind == ("command" if name in COMMANDS else "query"), name
        if name in CARD_ONLY:
            assert op.ai is INTERNAL and op.expose_api is False, name
            continue
        declared = {*(("summary",) if name in WITH_A_SUMMARY else ()), *(("check",) if name in CHECKS else ())}
        assert set(op.ai) == {"description", "risk", "asks", *declared}, name
        assert op.ai.get("check") == CHECKS.get(name), name
        assert {
            language: len(op.ai["asks"].get(language, ())) >= MIN_ASKS
            for language in ("en", "es")
        } == {"en": True, "es": True}, name
        assert op.ai["description"], name
        assert op.ai["risk"] == ("high" if name in HIGH_RISK else "normal"), name
        assert op.expose_api is True, name


def test_every_input_field_says_what_it_is():
    # The assistant reads the JSON Schema of each input: a field without a description is a guess.
    from live.operations import registry

    for name, op in registry.items():
        if not name.startswith("payment."):
            continue
        for field, info in op.input.model_fields.items():
            assert info.description, f"{name}: {field}"


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert payment().help.videos == {"es": "GLFTc6kYTk8", "en": "ajeaqIejNK0"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("PAYMENT-F01", "PAYMENT-F08"), "OK2ZK8gru1U", "SfCZrov4jeA"),
    (("PAYMENT-F02", "PAYMENT-F03", "PAYMENT-F04"), "yorr2RF1IT0", "hZyk-TWJJ9g"),
    (("PAYMENT-F05",), "zIv0o81BH58", "MMZbN9sJ6Eo"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("payment", language) == help_videos.by_task(TASK_VIDEOS, language)
