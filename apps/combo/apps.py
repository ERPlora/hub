"""The combo app: menus and combos sold at a closed price, with courses to pick from Inventory's
products, a supplement per choice and the VAT split a sale applies (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, Help, LiveAppConfig, Nav


class ComboConfig(LiveAppConfig):
    name = "apps.combo"
    label = "combo"
    kind = "app"
    verbose_name = _("Menus and combos")
    # Registered in the shell (ION_ICONS); `restaurant-outline` waits in UI-REQUESTS.md.
    icon = "ion:layers-outline"
    category = Category.CATALOG
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _(
        "Set menus and combos at a closed price, with courses, supplements and the right VAT."
    )
    description = _(
        "Menus and combos sells the menu of the day, the kids' menu or a sandwich with a drink at one "
        "closed price: each menu has its courses, each course the products the customer picks from, "
        "with a supplement when a choice costs more. Mark a dish as sold out, reorder courses and "
        "choices, and the till charges the menu with the right VAT: one line when it is eaten in or "
        "all its dishes are taxed the same, split per dish when it is sold to take away and they are not, "
        "while the stock of every dish goes down."
    )
    verticals = ["restaurant"]
    # A choice is a product of Inventory; a menu eaten in has a tax category of Taxes.
    requires = ["inventory", "tax"]
    # The menus' own photos (COMBO-F14, base.images): served by /p/media/ to anyone, as a table's menu shows them to
    # the customer who scans its QR.
    public_media = ["combo/combos/"]
    default_auto_field = "django.db.models.BigAutoField"
    # Why the till does not offer a choice, as the menu builder says it (``combo.choices.status`` of its locale).
    choices = {
        "status": (
            ("offered", _("Offered")),
            ("sold_out", _("Sold out")),
            ("product_inactive", _("Deactivated in Inventory")),
            ("product_sold_out", _("Sold out in Inventory")),
            ("product_deleted", _("No longer in the catalogue")),
            ("not_by_unit", _("Not sold by units in Inventory")),
            ("untaxed", _("No VAT category to take away")),
        )
    }
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). An «opción» or an «elección» of a course
    # is a choice (combo.option), as of a modifier group (modifier.option). live still reads «ordena» and «orden» as
    # «ordenador»'s stem, so they also name a device.
    assistant_synonyms = (
        ("opcion", "opciones", "eleccion", "elecciones", "option", "options", "choice", "choices"),
    )
    permissions = {
        "combo.view": _("View menus and price a menu line"),
        "combo.manage": _("Create, change, sort and retire menus, their courses and choices"),
        "combo.public": _("Open the menus' public page"),
    }
    # The page base's public door serves without a session at /p/<slug>/menu (COMBO-F17): whoever opens it holds
    # ``combo.public`` and nothing else.
    public_pages = {"menu": "combo.public"}
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["combo.*"],
        "hub_admin": ["combo.*"],
        "hub_manager": ["combo.*"],
        "hub_employee": ["combo.view"],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon. One entry, no tabbar.
    navigation = [Nav("menus", _("Menus"), "ion:layers-outline", "/combo/menus", permission="combo.manage")]
    help = Help(
        videos={"es": "lD2ucK9wKq8", "en": "O7MO-x7zeZA"},
        flow_videos={
            "COMBO-F02": {"es": ["yzOQ3_7BavE"], "en": ["H3yU_v0zMOg"]},
            "COMBO-F03": {"es": ["yzOQ3_7BavE"], "en": ["H3yU_v0zMOg"]},
            "COMBO-F04": {"es": ["yzOQ3_7BavE"], "en": ["H3yU_v0zMOg"]},
            "COMBO-F05": {"es": ["HJERGbDq7EM"], "en": ["OvK6JKkYZUY"]},
            "COMBO-F06": {"es": ["yWBBjnHESIU", "pqsvhM41p9E"], "en": ["8L4Z85dEmDQ", "E2zAyDUhJtU"]},
            "COMBO-F12": {"es": ["ohXQusLVaaA"], "en": ["GvBb0_DhBgw"]},
            "COMBO-F14": {"es": ["WzjAZGjL4N4"], "en": ["Lbm-ArC_AMU"]},
        },
    )

    def blueprint_datasets(self) -> list:
        """What of Menus and combos travels in an export of the business (BASE-F35): its menus, each with its courses,
        their choices and its photo."""
        from apps.combo import blueprint  # base.blueprint loads the apps' models, not loaded yet when this module is

        return blueprint.DATASETS

    def recoverable_from_copy(self) -> list:
        """What a separate copy of the business gives back when ERPlora's staff recovers from it (BASE-F114, COMBO-F15):
        each menu the business no longer has, made again by ``combo.combo.recover``; each course its menu no longer has,
        added again by ``combo.group.recover``; then each choice of a product that the business no longer offers in its
        course, offered again by ``combo.option.create``, the menu builder's own, each counted apart. It goes after
        Inventory, so a deleted product is back before its choices."""
        from apps.combo.queries import recovery  # the models are not loaded yet when this module is
        from base.recovery import Recoverable

        return [
            Recoverable(
                label=_("Menus"),
                reads_since="0002_combo_image",
                read=recovery.combos_in_copy,
                missing=recovery.combos_not_in_business,
                create="combo.combo.recover",
            ),
            Recoverable(
                label=_("Menu courses"),
                reads_since="0001_initial",
                read=recovery.groups_in_copy,
                missing=recovery.groups_not_in_business,
                create="combo.group.recover",
            ),
            Recoverable(
                label=_("Menu choices of products"),
                reads_since="0001_initial",
                read=recovery.options_in_copy,
                missing=recovery.options_not_in_business,
                create="combo.option.create",
            ),
        ]
