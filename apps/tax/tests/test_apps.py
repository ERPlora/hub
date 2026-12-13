"""The tax app declares its module metadata, its menu entries, its permissions, what each role gets and its hook of
the Home."""


import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from live.meta import Category, LiveAppConfig, Nav, SetupCheck, SetupStep, module_configs, permissions_for_role
from live.operations import INTERNAL, registry

from apps.tax import events as E
from base import activation, home
from base.tests.shell_icons import shell_icon_registry
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.till_words import till_words


def tax():
    return apps.get_app_config("tax")


def test_tax_is_an_installed_live_app():
    config = tax()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.tax"
    assert "apps.tax" in settings.INSTALLED_APPS
    # Taxes depends on no other app: inventory, service, sale and invoice depend on it.
    assert config.requires == []


def test_tax_is_a_free_module_of_the_sales_group():
    config = tax()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.SALES
    assert config.premium is False
    assert config.icon == "ion:calculator-outline"


def test_tax_is_in_the_store_and_in_every_vertical():
    # Every hair salon, restaurant and business that only invoices turns it on: nothing is priced or invoiced without it.
    config = tax()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["distribution", "hair_salon", "invoicing", "restaurant"]
    assert config.listed is True


def test_permissions():
    # Viewing includes calculating: the old `calculate_tax` went to the very same roles as `view_tax`.
    assert list(tax().permissions) == ["tax.view", "tax.manage"]


def test_roles_are_the_customer_roles_with_the_hub_prefix():
    assert set(tax().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
        "hub_accountant",
    }


def test_roles():
    config = tax()
    assert permissions_for_role([config], "hub_owner") == {"tax.view", "tax.manage"}
    assert permissions_for_role([config], "hub_admin") == {"tax.view", "tax.manage"}
    assert permissions_for_role([config], "hub_manager") == {"tax.view", "tax.manage"}
    # The old cashier and employee roles only consulted and calculated: both are hub_employee now.
    assert permissions_for_role([config], "hub_employee") == {"tax.view"}
    assert permissions_for_role([config], "hub_accountant") == {"tax.view"}


def test_navigation_is_the_four_tabs_with_iconify_icons():
    # The icons are those of the tab bar of its pages and the old menu's
    # (`pricetags`, `receipt`, `swap-horizontal`), all registered in the shell: an unregistered one
    # paints nothing (and HubIcon throws in development).
    entries = tax().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.path, entry.icon) for entry in entries
    ] == [
        ("categories", "Categories", "/tax/categories", "ion:pricetags-outline"),
        ("rules", "Rules", "/tax/rules", "ion:receipt-outline"),
        ("aliases", "Aliases", "/tax/aliases", "ion:swap-horizontal-outline"),
        # The business's tax region (TAX-F11), as Sales and Inventory keep their own settings.
        ("settings", "Settings", "/tax/settings", "ion:settings-outline"),
    ]


#: The reads that are no assistant tool: what names a rule on the assistant's card; the model reads the rules by their
#: list.
INTERNAL_READS = {"tax.rule.get"}


def test_every_operation_is_described_for_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: it sees every
    # operation, and a write says how risky it is (high: fiscal, bulk).
    ops = {name: op for name, op in registry.items() if name.startswith("tax.")}
    assert len(ops) == 19
    assert {name for name, op in ops.items() if op.ai is INTERNAL} == INTERNAL_READS
    for name, op in ops.items():
        if name in INTERNAL_READS:
            assert (op.kind, op.expose_api) == ("query", False), name
            continue
        assert isinstance(op.ai, dict) and str(op.ai.get("description", "")).strip(), (
            name
        )
        if op.kind == "command":
            assert op.ai.get("risk") in {"normal", "high"}, name
        else:
            assert "risk" not in op.ai, name


# The Home's step «Your taxes», which reads the same query as the notice of the tax screens (TAX-F17). The old module
# declared no panel and no bell row.


def test_the_homes_step_is_your_taxes_done_once_one_root_rule_applies_today():
    """The old module's item, same order: functional, as it declared it (`required: true`), done once one active root
    rule of any country applies today (the query the notice reads, without a country), for whoever manages taxes,
    leading to the rules (the old `/m/taxes/rules`)."""
    (step,) = tax().setup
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
        "rules",
        "tax.rule.status",
        {},
        [SetupCheck(field="configured", truthy=True)],
        "/tax/rules",
        "tax.manage",
        "ion:receipt-outline",
        [],
        20,
        True,
    )
    assert "configured" in registry[step.operation].output.model_fields
    assert home.setup_steps.level_of(f"tax.{step.key}", step.required) == home.setup_steps.LEVEL_FUNCTIONAL


def test_the_step_says_the_words_of_the_notice_in_the_language_of_whoever_reads_it():
    # A Spanish reader never reads a module's step in English.
    (step,) = tax().setup
    with translation.override("en"):
        english = (str(step.title), str(step.description))
    with translation.override("es"):
        spanish = (str(step.title), str(step.description))
    assert english == (
        "Your taxes",
        "Set up the VAT rates of the country you sell in so every sale and invoice carries the right tax.",
    )
    assert spanish == (
        "Tus impuestos",
        "Configura los tipos de IVA del país en el que vendes para que cada venta y cada factura lleve el impuesto "
        "correcto.",
    )


@pytest.mark.parametrize("language", ["en", "es"])
def test_the_store_and_the_home_speak_to_a_business_that_does_not_sell_at_a_counter(language):
    # A consultancy that only invoices turns Taxes on as well as a restaurant.
    config = tax()
    (step,) = config.setup
    with translation.override(language):
        for text in (config.summary, config.description, step.title, step.description):
            assert till_words(text, language) == [], str(text)


def test_the_step_is_refreshed_on_what_changes_the_rules_in_force_today():
    # A rule created (one or many), ended, deactivated or activated. Never the business's region: the step counts the
    # rules of any country and any region, so the region changes nothing.
    (step,) = tax().setup
    assert list(step.refresh_on) == E.RULE_IN_FORCE_EVENTS
    assert set(E.RULE_IN_FORCE_EVENTS) == {
        "tax.rule.created",
        "tax.rule.ended",
        "tax.rule.deactivated",
        "tax.rule.activated",
    }
    assert set(step.refresh_on) <= set(live_registry.subscribable[step.operation])


def test_the_steps_icon_is_registered():
    # The old module's `receipt`, the icon of the Rules tab.
    (step,) = tax().setup
    icons = shell_icon_registry()
    assert f"'{step.icon.removeprefix('ion:')}'" in icons


def test_taxes_brings_no_panels_and_no_bell_rows_to_the_home():
    # The old module declared neither (its module.json has `widgets` and `bell` null).
    assert (tax().widgets, tax().bell) == ([], [])


def test_taxes_is_mandatory_in_every_country_and_the_platform_may_turn_it_on():
    """No sale is priced without it, in any country, and turning it on binds the business to nobody, so the platform may
    turn it on by itself at sign-up."""
    assert tax().mandatory == {"countries": "all", "platform_turns_on": True}


@pytest.mark.parametrize("country", ["ES", "PT", "JP", ""])
def test_every_business_is_born_with_taxes_on_and_none_with_verifactu(country):
    """What the platform turns on by itself at sign-up, read from every app's declaration, is Taxes,
    in every country; never VeriFactu, which its owner turns on (it binds the business to the AEAT)."""
    assert "tax" in activation.born_on(country)
    assert "verifactu" not in activation.born_on(country)


def test_while_taxes_is_off_whoever_runs_a_business_of_any_country_is_asked_to_turn_it_on():
    for country, named in (("PL", "Poland"), ("JP", "Japan"), ("", "Spain")):
        with translation.override("en"):
            (step,) = home.mandatory_apps.mandatory_steps([tax()], on=frozenset(), hub_country=country)
        assert (step["key"], step["title"], step["description"]) == (
            "base.mandatory.tax",
            "Turn on Taxes",
            f"It is mandatory for businesses in {named}.",
        )
    with translation.override("es"):
        (step,) = home.mandatory_apps.mandatory_steps([tax()], on=frozenset(), hub_country="PT")
    assert (step["title"], step["description"]) == ("Activa Impuestos", "Es obligatoria para los negocios de Portugal.")
    assert home.mandatory_apps.mandatory_steps([tax()], on=frozenset({"tax"}), hub_country="PT") == []


def test_the_step_that_asks_to_turn_taxes_on_paints_an_icon_the_shell_has():
    """Its store icon (``calculator-outline``) is baked apart and the shell has not registered it: HubIcon would refuse
    it. The step paints Taxes as «My apps» does."""
    (step,) = home.mandatory_apps.mandatory_steps([tax()], on=frozenset(), hub_country="ES")
    registry = shell_icon_registry()
    assert step["icon"] == tax().navigation[0].icon
    assert f"'{step['icon'].removeprefix('ion:')}'" in registry


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert tax().help.videos == {"es": "yyBzIxP3eCg", "en": "3XtsIVMRXow"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("TAX-F02",), "A9nFeyCvAbQ", "nTVArJ9MhsA"),
    (("TAX-F03", "TAX-F04"), "8_UzQyd7JiQ", "-2AM34vDWm4"),
    (("TAX-F07",), "Xifu7kVbOe0", "zXiDlwQ1sTs"),
    (("TAX-F05",), "cs3OCfJvPjg", "ZjucdTFQ8tM"),
    (("TAX-F06",), "2uZNBribMXQ", "ocI95rmmhvA"),
    (("TAX-F13", "TAX-F14"), "E5-4AOlKnyM", "obkc8TRqkf4"),
    (("TAX-F08",), "zQgLuHvgn04", "Ly_I_Une8YI"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("tax", language) == help_videos.by_task(TASK_VIDEOS, language)
