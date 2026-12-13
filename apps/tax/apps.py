"""The tax app: fiscal categories, the rules that give each one its rate by country, region and date,
and the aliases the CSV importer of inventory recognises (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep

from apps.tax.choices import CHOICES
from apps.tax.events import RULE_IN_FORCE_EVENTS


class TaxConfig(LiveAppConfig):
    name = "apps.tax"
    label = "tax"
    blueprint_stays = {
        "TaxAlias": "internal",
        "TaxSettings": "settings",
    }
    kind = "app"
    verbose_name = _("Taxes")
    icon = "ion:calculator-outline"
    category = Category.SALES
    premium = False
    # The app store's texts, which register_apps writes to shared.app.
    summary = _(
        "Tax categories and the VAT rate of each one, by country, region and date."
    )
    description = _(
        "Taxes keeps the tax categories your products and services point to, and the rules that give "
        "each one its rate in your country or region and between two dates: VAT, IGIC or IPSI, exempt "
        "or not subject operations and the equivalence surcharge. It comes with the Spanish rates "
        "ready, lets you schedule a rate change ahead, never lets two rates apply on the same day, "
        "and is what your sales and invoices use to charge and declare each line."
    )
    # Every vertical's template carries it (base.catalog.verticals.template_apps); every business is born with it on anyway
    # (below).
    verticals = ["distribution", "hair_salon", "invoicing", "restaurant"]
    # Mandatory wherever the business is: no sale is priced without it. The Home asks whoever runs a business to turn it
    # on while it is off (base.home.mandatory_apps.mandatory_steps), and the platform turns it on by itself at sign-up
    # (base.activation.born_on, base.services.hub_registry.turn_on_born_apps): it binds the business to no authority.
    mandatory = {"countries": "all", "platform_turns_on": True}
    default_auto_field = "django.db.models.BigAutoField"
    permissions = {
        "tax.view": _("View tax categories, rules and the tax territory"),
        "tax.manage": _("Create tax categories and rules, and change the tax territory"),
    }
    # The countries a rule is set for, by their names: no field of the models labels them, so the
    # assistant's card would say their ISO codes.
    choices = CHOICES
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). Viewing
    # includes calculating; the old cashier role is an employee.
    role_permissions = {
        "hub_owner": ["tax.*"],
        "hub_admin": ["tax.*"],
        "hub_manager": ["tax.*"],
        "hub_employee": ["tax.view"],
        "hub_accountant": ["tax.view"],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon, and a keyword split over lines would look like one.
    # The old menu's icons; each entry is also a tab of the app's pages.
    navigation = [
        Nav("categories", _("Categories"), "ion:pricetags-outline", "/tax/categories", permission="tax.manage"),
        Nav("rules", _("Rules"), "ion:receipt-outline", "/tax/rules", permission="tax.manage"),
        Nav("aliases", _("Aliases"), "ion:swap-horizontal-outline", "/tax/aliases", permission="tax.manage"),
        # The business's tax region (TAX-F11).
        Nav("settings", _("Settings"), "ion:settings-outline", "/tax/settings", permission="tax.manage"),
    ]
    # The Home's step «Your taxes», order 20 and important, done once one active root rule of any country applies today
    # (TAX-F17: the query and the words of the notice of the tax screens), for whoever manages taxes, leading to the
    # rules. Refreshed on what changes the rules in force. The old module declared no panel and no bell row.
    setup = [
        SetupStep(
            key="rules",
            operation="tax.rule.status",
            configured_when=[SetupCheck(field="configured", truthy=True)],
            title=_("Your taxes"),
            description=_("Set up the VAT rates of the country you sell in so every sale and invoice carries the right tax."),
            icon="ion:receipt-outline",
            route="/tax/rules",
            permission="tax.manage",
            order=20,
            required=True,
            refresh_on=RULE_IN_FORCE_EVENTS,
        )
    ]
    help = Help(
        videos={"es": "yyBzIxP3eCg", "en": "3XtsIVMRXow"},
        flow_videos={
            "TAX-F02": {"es": ["A9nFeyCvAbQ"], "en": ["nTVArJ9MhsA"]},
            "TAX-F03": {"es": ["8_UzQyd7JiQ"], "en": ["-2AM34vDWm4"]},
            "TAX-F04": {"es": ["8_UzQyd7JiQ"], "en": ["-2AM34vDWm4"]},
            "TAX-F05": {"es": ["cs3OCfJvPjg"], "en": ["ZjucdTFQ8tM"]},
            "TAX-F06": {"es": ["2uZNBribMXQ"], "en": ["ocI95rmmhvA"]},
            "TAX-F07": {"es": ["Xifu7kVbOe0"], "en": ["zXiDlwQ1sTs"]},
            "TAX-F08": {"es": ["zQgLuHvgn04"], "en": ["Ly_I_Une8YI"]},
            "TAX-F13": {"es": ["E5-4AOlKnyM"], "en": ["obkc8TRqkf4"]},
            "TAX-F14": {"es": ["E5-4AOlKnyM"], "en": ["obkc8TRqkf4"]},
        },
    )

    def blueprint_datasets(self) -> list:
        """What of Taxes travels in an export of the business (BASE-F35): its own tax categories with their rules, never
        the factory catalogue."""
        from apps.tax import blueprint  # base.blueprint loads the apps' models, not loaded yet when this module is

        return blueprint.DATASETS
