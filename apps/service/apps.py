"""The service app: the catalog of services a salon sells, who performs each one, and the vouchers."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep

from apps.service.choices import CHOICES
from apps.service.events import SERVICE_EVENTS
from base.custom_fields import CustomFieldEntity


class ServiceConfig(LiveAppConfig):
    name = "apps.service"
    label = "service"
    blueprint_stays = {
        "ServiceSettings": "settings",
        "Assignment": "people",
        "Grant": "history",
        "GrantAdjustment": "history",
        "Redemption": "history",
    }
    kind = "app"
    choices = CHOICES
    verbose_name = _("Services")
    # The old module's `briefcase`, registered in the shell (ION_ICONS).
    icon = "ion:briefcase-outline"
    category = Category.CATALOG
    premium = False
    # The app store's texts, which register_apps writes to shared.app.
    summary = _(
        "Your service menu: prices, durations, who performs each service and prepaid session vouchers."
    )
    description = _(
        "Services keeps what your salon sells when it is not an article: each service with its price, "
        "its duration, its category and its tax category, and the professionals who perform it with "
        "their own price and time. The diary books from it and the till charges from it. It also keeps "
        "the vouchers: packs of sessions a customer pays once and spends over several visits, with "
        "their balance, their expiry, courtesies and corrections, and every session spent."
    )
    # Every hair salon turns it on at sign-up; the restaurant's template does not carry it.
    verticals = ["hair_salon"]
    # The tax category of each service (tax.TaxCategory), the professionals who perform it
    # (staff.Member) and the owner of a voucher (customer.Customer).
    requires = ["tax", "staff", "customer"]
    custom_field_entities = (
        CustomFieldEntity(
            "Service",
            _("Services"),
            known_by=("name", "category"),
            update="service.service.update",
            finder="apps.service.blueprint.finder_of_values",
        ),
    )
    # The services' own photos (SERVICE-F35; base.images): served by /p/media/ to the hub's sessions only.
    members_media = ["service/services/"]
    default_auto_field = "django.db.models.BigAutoField"
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). A «bono» (a voucher, a pack) is the
    # voucher of the catalogue (service.package) or the one sold to a customer (service.grant), and an «asignación»
    # (what one «asigna») is a professional's assignment to a service (service.assignment).
    assistant_synonyms = (
        ("bono", "bonos", "voucher", "vouchers", "pack", "packs", "package", "packages", "grant", "grants"),
        ("asignacion", "asignaciones", "assignment", "assignments"),
    )
    permissions = {
        "service.view_service": _("View services, settings and assigned professionals"),
        "service.add_service": _("Add services"),
        "service.change_service": _("Edit and restore services, and assign professionals"),
        "service.delete_service": _("Archive services"),
        "service.view_category": _("View categories"),
        "service.add_category": _("Create categories"),
        "service.change_category": _("Edit categories"),
        "service.delete_category": _("Delete categories"),
        "service.view_package": _("View packages"),
        "service.add_package": _("Create packages"),
        "service.change_package": _("Edit packages"),
        "service.delete_package": _("Delete packages"),
        "service.grant_package": _("Give packages to customers"),
        "service.redeem_package": _("Use sessions of a package"),
        "service.view_package_balance": _("View sold packages, their balances and movements"),
        "service.view_orphan_grant": _("View packages without a customer"),
        "service.void_grant": _("Void sold packages"),
        "service.adjust_grant": _("Adjust sold packages and tell their sale later"),
        "service.return_session": _("Give sessions back when a sale is voided or refunded"),
        "service.manage_settings": _("Change the settings"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). The old cashier
    # role is gone: what it had (view, spend sessions, grant vouchers) is the employee's.
    role_permissions = {
        "hub_owner": ["service.*"],
        "hub_admin": ["service.*"],
        "hub_manager": [
            "service.view_service",
            "service.add_service",
            "service.change_service",
            "service.view_category",
            "service.add_category",
            "service.change_category",
            "service.view_package",
            "service.add_package",
            "service.change_package",
            "service.grant_package",
            "service.redeem_package",
            "service.view_package_balance",
            "service.view_orphan_grant",
            "service.void_grant",
            "service.adjust_grant",
            "service.return_session",
        ],
        "hub_employee": [
            "service.view_service",
            "service.add_service",
            "service.view_category",
            "service.view_package",
            "service.view_package_balance",
            "service.redeem_package",
            "service.grant_package",
        ],
    }
    # The Home's step «Your service catalogue», order 31 and important, done once one offered service can be charged
    # (its tax category alive), for whoever adds services, leading to the list of services. Refreshed on what changes
    # the services on offer. The old module declared no panel and no bell row.
    setup = [
        SetupStep(
            key="catalog",
            operation="service.catalog.status",
            configured_when=[SetupCheck(field="sellable_services", truthy=True)],
            title=_("Your service catalogue"),
            description=_("Add the services you sell, with their price and duration."),
            icon="ion:briefcase-outline",
            route="/service/services",
            permission="service.add_service",
            order=31,
            required=True,
            refresh_on=SERVICE_EVENTS,
        )
    ]
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon. Each entry is also a tab of the app's pages.
    # SERVICE-F25: the holds of the till nobody charged in a day are marked expired by the worker as the system (cron
    # in UTC), at most once an hour and only from the hour its ``pending`` says a hold's day ended. Reading a balance
    # already skips them.
    scheduled_tasks = [
        {
            "name": "expire_session_holds",
            "operation": "service.session.expire",
            "cron": "0 * * * *",
            "catch_up": "collapse",
            "pending": "service.session.next_expiry",
        }
    ]
    navigation = [
        Nav("services", _("Services"), "ion:briefcase-outline", "/service/services", permission="service.view_service"),
        Nav(
            "categories",
            _("Categories"),
            "ion:pricetags-outline",
            "/service/categories",
            permission="service.view_category",
        ),
        Nav("packages", _("Packages"), "ion:gift-outline", "/service/packages", permission="service.view_package"),
        Nav(
            "settings", _("Settings"), "ion:settings-outline", "/service/settings",
            permission="service.manage_settings",
        ),
    ]
    help = Help(
        videos={"es": "toNEQIwtQDY", "en": "vxEm9WTDpi0"},
        flow_videos={
            "SERVICE-F01": {"es": ["LbOhuQ82bpw"], "en": ["RncbXpYLq-I"]},
            "SERVICE-F02": {"es": ["LbOhuQ82bpw"], "en": ["RncbXpYLq-I"]},
            "SERVICE-F03": {"es": ["Vr7GaLsXYy0"], "en": ["Ul5ANHNCxTo"]},
            "SERVICE-F04": {"es": ["LbOhuQ82bpw"], "en": ["RncbXpYLq-I"]},
            "SERVICE-F05": {"es": ["RWYUlcw0l1E"], "en": ["Qsj0GNWpM4s"]},
            "SERVICE-F07": {"es": ["lSNrQpprRDU"], "en": ["VXDOqc0EWU8"]},
            "SERVICE-F08": {"es": ["lSNrQpprRDU"], "en": ["VXDOqc0EWU8"]},
            "SERVICE-F12": {"es": ["oD_kZLu2xYQ"], "en": ["3XPQhS5SNrc"]},
            "SERVICE-F13": {"es": ["oD_kZLu2xYQ"], "en": ["3XPQhS5SNrc"]},
            "SERVICE-F31": {"es": ["zX1YGJDGZgs"], "en": ["P2zoniTyTbU"]},
            "SERVICE-F32": {"es": ["zX1YGJDGZgs"], "en": ["P2zoniTyTbU"]},
            "SERVICE-F34": {"es": ["iwYWp1dXD4M"], "en": ["ySTtkglGMOk"]},
            "SERVICE-F35": {"es": ["iwYWp1dXD4M"], "en": ["ySTtkglGMOk"]},
        },
    )

    def recoverable_from_copy(self) -> list:
        """The platform asks (``base.tenancy.recovery``) what a separate copy of the business gives back when the staff
        recovers from it (BASE-F114), in this order: first the categories the business lacks
        (``queries.recovery.categories_in_copy``, ``queries.recovery.categories_not_in_business``), each made again by
        ``service.category.recover``: created by ``service.category.create``, the screen's own, parents first;
        then the services the copy offers and the business
        lacks (``queries.recovery.recoverable_services_in_copy``, ``queries.recovery.services_not_in_business``), each made again by
        ``service.service.recover``: created by ``service.service.create``, the screen's own, in its category (the same
        one, or the one brought back just before with its name), and assigned to each professional who performed it
        there and the business still has, by ``service.assignment.assign``, the screen's own too; last, what a category
        brought back had inside it and the business keeps where deleting it left it (SERVICE-F08), each service and
        each subcategory put back into it by its own link, counted apart because it touches what the business has."""
        from apps.service import queries  # the models are not loaded yet when this module is
        from base.recovery import Recoverable

        return [
            Recoverable(
                label=_("Service categories"),
                reads_since="0001_initial",
                read=queries.recovery.categories_in_copy,
                missing=queries.recovery.categories_not_in_business,
                create="service.category.recover",
            ),
            Recoverable(
                label=self.verbose_name,
                reads_since="0003_service_image",
                read=queries.recovery.recoverable_services_in_copy,
                missing=queries.recovery.services_not_in_business,
                create="service.service.recover",
            ),
            Recoverable(
                label=_("Service links to categories"),
                reads_since="0001_initial",
                read=queries.recovery.categories_in_copy,
                missing=queries.recovery.service_links_not_in_business,
                create="service.service.return_to_category",
            ),
            Recoverable(
                label=_("Subcategory links to categories"),
                reads_since="0001_initial",
                read=queries.recovery.categories_in_copy,
                missing=queries.recovery.subcategory_links_not_in_business,
                create="service.category.return_to_parent",
            ),
        ]

    def blueprint_datasets(self) -> list:
        """What of Services travels in an export of the business (BASE-F35) besides its categories and services, which
        the platform carries: its vouchers."""
        from apps.service import blueprint  # base.blueprint loads the apps' models, not loaded yet when this module is

        return blueprint.DATASETS
