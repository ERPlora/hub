"""The verifactu app: the VeriFactu billing records of every document Invoicing issues, chained by their SHA-256
fingerprint, with their QR, validated against the AEAT's schemas and sent to the AEAT through ERPlora's gateway
(WORKBOOK.md)."""

from django.utils.functional import lazy
from django.utils.translation import gettext_lazy as _
from live.meta import Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep, Widget

from apps.verifactu import events as E

VIEW = "verifactu.view_record"
#: VeriFactu binds the taxpayers of Spain alone (RD 1007/2023, Orden HAC/1177/2024); the Canary Islands, Ceuta and
#: Melilla are regions of ES, not other countries.
SPAIN = "ES"


def sending_route_description() -> str:
    """The Home's step text, read in the business at work when the Home asks for it."""
    from apps.verifactu.queries import route  # the models are not loaded yet when this module is

    return route.setup_step_description()


class VerifactuConfig(LiveAppConfig):
    name = "apps.verifactu"
    label = "verifactu"
    blueprint_stays = {
        "Config": "fiscal",
        "OwnCertificate": "fiscal",
        "Chain": "fiscal",
        "SendControl": "fiscal",
        "Record": "fiscal",
        "Event": "fiscal",
        "AeatRecord": "fiscal",
    }
    kind = "app"
    verbose_name = _("VeriFactu")
    icon = "ion:shield-checkmark-outline"
    category = Category.SALES
    premium = False
    # The app store's texts, which register_apps writes to shared.app.
    summary = _(
        "Every invoice and receipt becomes a chained VeriFactu record with its QR, sent to the AEAT."
    )
    description = _(
        "VeriFactu turns every document Invoicing issues into its billing record for the Spanish tax agency: "
        "chained to the previous one by its SHA-256 fingerprint, with the QR the customer can check, validated "
        "against the AEAT's official schemas and sent in order, respecting the waiting time the AEAT asks for. "
        "What cannot go out waits in the queue and leaves by itself; a rejected record is corrected with a new one. "
        "Records, queue, audit events and the chain's recovery are all here, in the test environment until you go "
        "live."
    )
    # In no template: it binds the business to the AEAT until the end of the calendar year and never goes off once on
    # (VERIFACTU-F32), so its owner turns it on from Apps.
    verticals = []
    # Mandatory in Spain: the Home asks whoever runs a business there to turn it on while it is off
    # (base.home.mandatory_apps.mandatory_steps). The platform never turns it on by itself: it binds the business to the AEAT until the
    # end of the calendar year and needs its authorisation, so its owner does, from Apps.
    mandatory = {"countries": [SPAIN], "platform_turns_on": False}
    # A record is born from an issued invoice, read from its row (a foreign key).
    requires = ["invoice"]
    default_auto_field = "django.db.models.BigAutoField"
    permissions = {
        "verifactu.view_record": _("View records, the queue, events and the chain, and verify the chain"),
        "verifactu.add_record": _("Register an issued invoice"),
        "verifactu.transmit_record": _("Send the queue to the AEAT, ask the AEAT and test the connection"),
        "verifactu.correct_record": _("Fix and cancel records"),
        "verifactu.configure": _("Upload the certificate, switch to production and recover the chain"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). Receiving the account's
    # photo (``verifactu.sync_config``) is declared by no role: only the system holds it.
    role_permissions = {
        "hub_owner": ["verifactu.*"],
        "hub_admin": ["verifactu.*"],
        "hub_manager": [
            "verifactu.view_record",
            "verifactu.add_record",
            "verifactu.transmit_record",
        ],
        "hub_employee": [
            "verifactu.view_record",
            "verifactu.add_record",
            "verifactu.transmit_record",
        ],
        "hub_accountant": ["verifactu.view_record"],
    }
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with `icon =` as the
    # module's own icon. Registered icons only (packages/ui/src/shell/icons.ts): the old document-text-outline
    # waits in UI-REQUESTS.md.
    navigation = [
        Nav("records", _("Records"), "ion:list-outline", "/verifactu/records", permission="verifactu.transmit_record"),
        Nav(
            "contingency",
            _("Contingency"),
            "ion:warning-outline",
            "/verifactu/contingency",
            permission="verifactu.transmit_record",
        ),
        Nav("events", _("Events"), "ion:time-outline", "/verifactu/events", permission="verifactu.transmit_record"),
        Nav(
            "recovery", _("Recovery"), "ion:shield-checkmark-outline", "/verifactu/recovery",
            permission="verifactu.transmit_record",
        ),
        Nav("config", _("Configuration"), "ion:key-outline", "/verifactu/config", permission="verifactu.configure"),
        Nav("settings", _("Settings"), "ion:settings-outline", "/verifactu/settings", permission="verifactu.configure"),
    ]
    help = Help(
        videos={"es": "IEA59fmb9Oc", "en": "dqtgpVRP34k"},
        flow_videos={
            "VERIFACTU-F04": {"es": ["gTZgE4yoLAI"], "en": ["Wcwtfc4F3iE"]},
            "VERIFACTU-F12": {"es": ["gTZgE4yoLAI"], "en": ["Wcwtfc4F3iE"]},
            "VERIFACTU-F16": {"es": ["9nKulUelKG4"], "en": ["Mr25smTLpg4"]},
            "VERIFACTU-F17": {"es": ["DolfhjqSg-0"], "en": ["qJ7C9MuQCjE"]},
        },
    )
    # The Home's step is done once the chosen way could carry the records to the AEAT's production environment
    # (VERIFACTU-F08), whatever the plan. Its level is base's: functional in testing, which files without it while the
    # till sells; ⛔ legal where the hub files in production, which refuses every sale without it
    # (``base.home.setup_steps.LEGAL_IN_PRODUCTION``, on the row's ``environment``). Only a business in Spain is asked: outside it
    # VeriFactu seals and sends nothing (``queries.country.outside_spain``), and a hub without a country (a demo,
    # ERPlora's own) is in Spain, base's reading (``base.business.country_or_market``). Each panel is refreshed by
    # the events live.py re-runs it on; the latest events are a component of the app, which names each event's
    # type in the reader's language. Registered icons only: `stats-chart-outline` waits in UI-REQUESTS.md.
    setup = [
        SetupStep(
            key="sending_route",
            operation="verifactu.config.get",
            configured_when=[SetupCheck(field="route_ready_for_production", truthy=True)],
            title=_("Set up VeriFactu"),
            description=lazy(sending_route_description, str)(),
            icon="ion:shield-checkmark-outline",
            route="/verifactu/config",
            permission="verifactu.configure",
            required=True,
            countries=(SPAIN,),
            refresh_on=[E.CONFIG_CHANGED],
        )
    ]
    widgets = [
        Widget(
            key="pending",
            title=_("VeriFactu pending"),
            icon="ion:shield-checkmark-outline",
            size="sm",
            permission=VIEW,
            default=True,
            refresh_on=E.RECORD_EVENTS,
            kind="kpi",
            operation="verifactu.stats.compliance_summary",
            map={"value": "not_in_aeat_count"},
            options={"format": "number"},
        ),
        Widget(
            key="contingency",
            title=_("Contingency queue"),
            icon="ion:warning-outline",
            size="sm",
            permission=VIEW,
            refresh_on=E.RECORD_EVENTS,
            kind="stat",
            operation="verifactu.stats.contingency_summary",
            map={"value": "queued_count", "severity": "severity"},
            options={"format": "number", "label": _("In contingency queue")},
        ),
        Widget(
            key="by_status",
            title=_("Records by status"),
            icon="ion:list-outline",
            size="md",
            permission=VIEW,
            refresh_on=E.RECORD_EVENTS,
            kind="bar-list",
            operation="verifactu.stats.records_by_status",
            map={"label": "label", "value": "total"},
            options={"valueFormat": "number"},
        ),
        Widget(
            key="events",
            title=_("Recent AEAT events"),
            icon="ion:time-outline",
            size="md",
            permission=VIEW,
            refresh_on=E.ALL,
            component="RecentEventsPanel",
        ),
    ]
    # The queue's send (VERIFACTU-F20): the worker runs it in each business as the system, at most every minute (cron in
    # UTC) and only while ``pending`` says a chain has something to send; each chain waits the TiempoEsperaEnvio the AEAT
    # answered.
    scheduled_tasks = [
        {
            "name": "process_queue",
            "operation": "verifactu.contingency.process",
            "cron": "* * * * *",
            "catch_up": "collapse",
            "pending": "verifactu.contingency.next_pass",
        },
    ]

    def can_enable(self, ctx) -> str | None:
        """VERIFACTU-F01: the platform's ``base.app.enable`` asks before turning the app on: only in Spain, with the
        reason (``queries.app_hooks.enable_refusal``)."""
        from apps.verifactu import queries  # the models are not loaded yet when this module is

        return queries.app_hooks.enable_refusal(ctx)

    def can_disable(self, ctx) -> str | None:
        """VERIFACTU-F32: the platform's ``base.app.disable`` asks before turning the app off: in Spain it never goes
        off once on, with the legal reason (``queries.app_hooks.disable_refusal``); outside Spain it goes off."""
        from apps.verifactu import queries  # the models are not loaded yet when this module is

        return queries.app_hooks.disable_refusal(ctx)

    def fiscal_pending_since(self):
        """The worker's visit to each business (``base.visit_readings``) asks, in its database, since when the oldest
        production record not in the AEAT yet waits (``queries.app_hooks.oldest_unsent_at``), or ``None``: its age
        pages the team after 5 minutes (``ERPlora/Fiscal`` ``OldestPendingAgeSeconds``)."""
        from apps.verifactu import queries  # the models are not loaded yet when this module is

        return queries.app_hooks.oldest_unsent_at()

    fiscal_archive_models = ("Chain", "Record", "Event")

    def fiscal_documents_kept(self) -> bool:
        """The platform asks (``base.tenancy.offboarding``) before it drops the database of a business that left: its
        records for the tax authority here are documents to keep, so the database stays; they go to the fiscal archive
        first (``fiscal_archive_models``)."""
        from apps.verifactu import queries  # the models are not loaded yet when this module is

        return queries.app_hooks.keeps_fiscal_documents()

    def fiscal_record_states(self, conn) -> dict:
        """The platform asks (``base.tenancy.restore``) before it puts a business's database back as it was
        at a moment, in its database and in the copy, through ``conn``, a direct connection to one of them: what each
        production record says of its life at the AEAT, by id (``queries.app_hooks.record_states``)."""
        from apps.verifactu import queries  # the models are not loaded yet when this module is

        return queries.app_hooks.record_states(conn)
