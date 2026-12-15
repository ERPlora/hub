"""The tips app declares its module metadata, its permissions and what each role gets."""

from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.assistant.fields import choice_label
from live.meta import Category, CheckoutStep, Help, LiveAppConfig, SetupCheck, module_configs, permissions_for_role
from live.operations import INTERNAL, registry

from base.queries import app_help
from base.tests.shell_icons import shell_icon_registry

PERMISSIONS = ["tip.view_tip", "tip.add_tip", "tip.manage", "tip.manage_settings"]


def config():
    return apps.get_app_config("tip")


def test_it_is_an_installed_live_app():
    assert isinstance(config(), LiveAppConfig)
    assert config().name == "apps.tip"
    assert "apps.tip" in settings.INSTALLED_APPS


def test_it_requires_what_it_reads_and_records_in():
    # A tip goes with its sale and its payment method (Sales), enters the open drawer (Cash register) and belongs to a
    # member of the team (Staff).
    assert config().requires == ["sale", "cash_register", "staff"]


def test_it_is_a_free_module_of_the_people_group_with_a_registered_icon():
    assert config().kind == "app"
    assert config() in module_configs()
    assert config().category is Category.PEOPLE
    assert config().premium is False
    assert f"'{config().icon.removeprefix('ion:')}'" in shell_icon_registry()


def test_it_is_in_the_store_and_in_the_restaurant_and_hair_salon_templates():
    assert str(config().verbose_name) == "Tips"
    assert 0 < len(str(config().summary)) <= 120
    assert str(config().description)
    assert config().listed is True
    assert sorted(config().verticals) == ["hair_salon", "restaurant"]


def test_its_menu_opens_the_tips_the_split_the_report_and_the_settings_to_whoever_manages_them_and_my_tips_to_all():
    # Whoever only records tips sees «My tips» alone, so Tips opens straight on their own.
    assert [(nav.id, nav.path, nav.permission) for nav in config().navigation] == [
        ("tips", "/tip/tips", "tip.manage"),
        ("split", "/tip/split", "tip.manage"),
        ("report", "/tip/report", "tip.manage"),
        ("settings", "/tip/settings", "tip.manage"),
        ("mine", "/tip/mine", "tip.view_tip"),
    ]
    assert [str(nav.label) for nav in config().navigation] == ["Tips", "Tip pooling", "Report", "Settings", "My tips"]
    with translation.override("es"):
        assert str(config().navigation[1].label) == "Reparto"
    for nav in config().navigation:
        assert f"'{nav.icon.removeprefix('ion:')}'" in shell_icon_registry(), nav.id


def test_permissions():
    assert list(config().permissions) == PERMISSIONS


def test_what_each_role_may_do():
    for role in ("hub_owner", "hub_admin"):
        assert permissions_for_role([config()], role) == set(PERMISSIONS), role
    assert permissions_for_role([config()], "hub_manager") == {"tip.view_tip", "tip.add_tip", "tip.manage"}
    assert permissions_for_role([config()], "hub_employee") == {"tip.view_tip", "tip.add_tip"}


def test_its_operations_are_the_ones_of_this_layer():
    assert sorted(name for name in registry if name.startswith("tip.")) == [
        "tip.declaration.add",
        "tip.payout.add",
        "tip.payout.due",
        "tip.policy.get",
        "tip.policy.preview",
        "tip.pool.get",
        "tip.pool.reopen",
        "tip.pool.settle",
        "tip.report.get",
        "tip.report.mine",
        "tip.rule.create",
        "tip.rule.delete",
        "tip.rule.get",
        "tip.rule.role",
        "tip.rule.roles",
        "tip.rule.update",
        "tip.sale.refund",
        "tip.sale.returned",
        "tip.sale.void",
        "tip.settings.get",
        "tip.settings.update",
        "tip.suggestion.get",
        "tip.tip.add",
        "tip.tip.find",
        "tip.tip.get",
        "tip.tip.list",
        "tip.tip.method",
        "tip.tip.sale",
        "tip.tip.update",
        "tip.tip.void",
    ]


def test_it_adds_its_step_to_the_charge_for_whoever_records_tips_where_the_settings_ask_for_a_tip():
    # Sales mounts it between the amount and the tenders without knowing Tips (SALE-F39, TIP-F02), and its refund window
    # says what of the sale's tips goes back with it refunded whole (SALE-F31, TIP-F06).
    assert config().checkout == [
        CheckoutStep(
            key="tip",
            component="TipStep",
            permission="tip.add_tip",
            operation="tip.settings.get",
            asked_when=[SetupCheck(field="enabled", truthy=True)],
            refresh_on=["tip.settings.updated"],
            returned="tip.sale.returned",
        )
    ]


#: What the assistant's cards and the checks of the writes read to find the sale and the payment method of a new tip, the
#: tip an adjustment or a void takes and the roles of a rule's lines, by the words said: no tool of the assistant.
INTERNAL_READS = {"tip.rule.role", "tip.rule.roles", "tip.tip.find", "tip.tip.method", "tip.tip.sale"}


def test_every_operation_but_the_reads_of_what_was_said_is_described_for_the_assistant():
    tips = {name: op for name, op in registry.items() if name.startswith("tip.")}
    assert {name for name, op in tips.items() if op.ai is INTERNAL} == INTERNAL_READS
    for name, op in tips.items():
        if name not in INTERNAL_READS:
            assert isinstance(op.ai, dict) and str(op.ai.get("description", "")).strip(), name


def test_the_report_s_views_are_named_as_its_screen_names_them():
    # The assistant says «Por turno», never the code «shift», when it answers with the report (tip.report.get).
    for language, names in (("en", ["By person", "By shift"]), ("es", ["Por persona", "Por turno"])):
        with translation.override(language):
            assert [str(choice_label("tip", "report", "by", view)) for view in ("person", "shift")] == names


def test_its_screens_open_their_help_without_a_tour_yet():
    # Declared, its «?» shows what its WORKBOOK says in the person's language.
    assert config().help == Help()
    assert "tip" in app_help.ready_apps()
