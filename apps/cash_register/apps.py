"""The cash register app: the drawer's cash by shifts — sessions with their opening float, the cash in and
out recorded by hand, the counts by notes and coins, and the close that compares the expected cash with
the counted one (WORKBOOK.md). The sale lines of a shift are read from sale, its requirement."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep, Widget

from apps.cash_register.events import SESSION_EVENTS, SETTINGS_UPDATED

#: Several movements said by how many come before their amount: «dos entradas de» 20 €, «3 salidas de» 10 €, «two
#: entries of» 20 €. Only before «de» or «of»: «dos entradas para el concierto» and «two entries to the waitlist» are
#: no movement.
COUNTED_MOVEMENTS = (
    *(
        f"{count} {kind} de"
        for count in ("dos", "tres", "cuatro", "cinco", "2", "3", "4", "5")
        for kind in ("entradas", "salidas", "movimientos")
    ),
    *(f"{count} entries of" for count in ("two", "three", "four", "five", "2", "3", "4", "5")),
)


class CashRegisterConfig(LiveAppConfig):
    name = "apps.cash_register"
    label = "cash_register"
    blueprint_stays = {
        "Settings": "settings",
        "SessionCounter": "internal",
        "Session": "history",
        "Movement": "history",
        "Count": "history",
    }
    # The report a session prints, as the session's screen says it.
    choices = {
        "report": (
            ("x", pgettext_lazy("cash register report", "Partial report (X)")),
            ("z", pgettext_lazy("cash register report", "Cash closing (Z)")),
        )
    }
    kind = "app"
    verbose_name = _("Cash register")
    icon = "ion:cash-outline"
    category = Category.SALES
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _(
        "Open and close the drawer by shifts, record cash in and out, count it and see the difference."
    )
    description = _(
        "Cash register keeps the drawer's cash by shifts. Open a session with the float in the drawer; the "
        "cash sales, voids and refunds of the till show up by themselves, and the cash brought in or taken out "
        "is recorded with its reason. Count the drawer by notes and coins and close the shift: the expected "
        "cash, the counted one and the difference stay for good, a closed shift never changes, a forgotten one "
        "closes itself at the end of the day, and the shift report prints as an X or a Z report."
    )
    verticals = ["hair_salon", "restaurant"]
    # The shift's sale lines are sale's own charges, voids and refunds (read from its models).
    requires = ["sale"]
    default_auto_field = "django.db.models.BigAutoField"
    # What these words mean to the Hub's assistant (base.assistant.relevance.synonyms). An «arqueo», a «recuento» or a «conteo» of
    # the drawer is a count (cash_register.count), the «moneda» or «divisa» of the business is its currency
    # (cash_register.currency), and «una entrada», «una salida» or «un movimiento», or several of them by their count,
    # is a movement (cash_register.movement). Those go as phrases: a bare «entrada» shares its stem with «entre» and
    # «entra», and a bare «salida» is also a clock-out or a dish that left the pass. «Las cajas de la» barra or tienda
    # are the tills (cash_register.register), which Inventory's «cajas de» goods would otherwise hide.
    assistant_synonyms = (
        ("arqueo", "recuento", "conteo", "count"),
        ("divisa", "moneda", "currency"),
        (
            "movement",
            "un movimiento",
            "una entrada",
            "una salida",
            "otro movimiento",
            "otra entrada",
            "otra salida",
            *COUNTED_MOVEMENTS,
        ),
        ("register", "cajas de la"),
    )
    assistant_settings = ("cash_register.settings.get",)
    permissions = {
        "cash_register.view_session": _("View sessions, settings, drawers and currency"),
        "cash_register.view_all_sessions": _("View everyone's sessions"),
        "cash_register.add_session": _("Open a cash register session"),
        "cash_register.close_session": _("Close a cash register session"),
        "cash_register.view_movement": _("View cash movements"),
        "cash_register.add_movement": _("Record cash in and out"),
        "cash_register.view_count": _("View cash counts"),
        "cash_register.add_count": _("Record cash counts"),
        "cash_register.view_expected_totals": _("See the expected cash during a blind count"),
        "cash_register.manage_settings": _("Change the settings and drawers"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). The employee is the
    # cashier: opens, records, counts and closes, and reads their own shifts. The manager also sees a blind count's
    # expected and every shift.
    role_permissions = {
        "hub_owner": ["cash_register.*"],
        "hub_admin": ["cash_register.*"],
        "hub_manager": [
            "cash_register.view_session",
            "cash_register.view_all_sessions",
            "cash_register.add_session",
            "cash_register.close_session",
            "cash_register.view_movement",
            "cash_register.add_movement",
            "cash_register.view_count",
            "cash_register.add_count",
            "cash_register.view_expected_totals",
        ],
        "hub_employee": [
            "cash_register.view_session",
            "cash_register.add_session",
            "cash_register.close_session",
            "cash_register.view_movement",
            "cash_register.add_movement",
            "cash_register.view_count",
            "cash_register.add_count",
        ],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon. Registered icons only (packages/ui/src/shell/icons.ts).
    navigation = [
        Nav(
            "sessions",
            _("Cash register"),
            "ion:cash-outline",
            "/cash_register/sessions",
            permission="cash_register.view_session",
        ),
        Nav(
            "settings", _("Settings"), "ion:settings-outline", "/cash_register/settings",
            permission="cash_register.manage_settings",
        ),
    ]
    help = Help(
        videos={"es": "rqBH2VUFcko", "en": "IEzfwEgMXwM"},
        flow_videos={
            "CASH_REGISTER-F01": {"es": ["dgr-M9sxkV0"], "en": ["zrWOUH8Kb4s"]},
            "CASH_REGISTER-F02": {"es": ["HoqsdW2qM-8"], "en": ["IjMK8xGz_T0"]},
            "CASH_REGISTER-F03": {"es": ["Ftpqm8vFpHo"], "en": ["KOYwIoKqcw4"]},
            "CASH_REGISTER-F05": {"es": ["8AHpbffKmlo"], "en": ["ZEo0EiJqlDU"]},
            "CASH_REGISTER-F06": {"es": ["RCCtdEgyaV8"], "en": ["n4dY9lEBttg"]},
            "CASH_REGISTER-F07": {"es": ["dgr-M9sxkV0"], "en": ["zrWOUH8Kb4s"]},
            "CASH_REGISTER-F08": {"es": ["uaqdwweCK5Q"], "en": ["liCdrUnVem0"]},
            "CASH_REGISTER-F09": {"es": ["uaqdwweCK5Q"], "en": ["liCdrUnVem0"]},
            "CASH_REGISTER-F11": {"es": ["dO3Ju_an_fs"], "en": ["kMgq2HIRE8I"]},
        },
    )
    # The Home's step and panels, on the queries the drawer's own screens read. The factory values apply from the
    # start, so «Your cash drawer» waits for the business's own save (CASH_REGISTER-F01), even of the values as they
    # came.
    setup = [
        SetupStep(
            key="drawer",
            operation="cash_register.settings.get",
            configured_when=[SetupCheck(field="updated_at", truthy=True)],
            title=_("Your cash drawer"),
            description=_(
                "Decide how the till opens and closes: the opening float, the closing count and whether charging in "
                "cash needs an open session."
            ),
            icon="ion:cash-outline",
            route="/cash_register/settings",
            permission="cash_register.manage_settings",
            order=90,
            required=False,
            refresh_on=[SETTINGS_UPDATED],
        )
    ]
    # CASH_REGISTER-F12: the open session's expected cash, to whoever may see it on a blind count (F07), and the
    # differences of the last eight closed sessions, to whoever reads the sessions.
    widgets = [
        # A KPI says its name once, in its title; money is in the hub's currency.
        Widget(
            key="current_session",
            title=_("Cash register (current session)"),
            icon="ion:cash-outline",
            size="sm",
            permission="cash_register.view_expected_totals",
            default=True,
            refresh_on=SESSION_EVENTS,
            kind="kpi",
            operation="cash_register.session.list",
            params={"status": "open", "limit": 1},
            map={"value": "expected_balance"},
            options={"format": "currency"},
        ),
        Widget(
            key="recent_sessions",
            title=_("Recent discrepancies"),
            icon="ion:swap-vertical-outline",
            size="md",
            permission="cash_register.view_session",
            refresh_on=SESSION_EVENTS,
            kind="bar-list",
            operation="cash_register.session.list",
            params={"status": "closed", "sort": "closed_at", "dir": "desc", "limit": 8},
            map={"label": "number", "value": "difference"},
            options={"valueFormat": "currency"},
        ),
    ]
    # The daily auto-close (CASH_REGISTER-F10): the worker runs it as the system at the cut-off of the open session
    # (its ``pending``, read in the business's own hour), and never while nothing can close. Opening a session
    # applies it too, so a forgotten shift never blocks the next one meanwhile.
    scheduled_tasks = [
        {
            "name": "auto_close_sessions",
            "operation": "cash_register.session.auto_close",
            "cron": "*/5 * * * *",
            "catch_up": "collapse",
            "pending": "cash_register.session.next_auto_close",
        }
    ]

    fiscal_archive_models = ("Register", "Session", "Movement", "Count")

    def fiscal_documents_kept(self) -> bool:
        """The platform asks (``base.tenancy.offboarding``) before it drops the database of a business that left: its
        cash movements are documents to keep, so the database stays; they go to the fiscal archive first
        (``fiscal_archive_models``)."""
        from apps.cash_register import queries  # the models are not loaded yet when this module is

        return queries.movements.keeps_fiscal_documents()

    def blueprint_datasets(self) -> list:
        """What of Cash register travels in an export of the business (BASE-F35): its drawers, never a session."""
        from apps.cash_register import blueprint  # base.blueprint loads the apps' models, not loaded yet when this module is

        return blueprint.DATASETS
