"""``manage.py create_platform_hub [--rename] [--execute]``: bring up ERPlora's own hub, repeatably.

ERPlora's platform hub issues ERPlora's invoices to its customers, posted by the SaaS to
``/internal/platform/invoices`` (``base.internal``). Ported from the old SaaS's ``ensure_platform_hub``: idempotent and a
dry run unless ``--execute``; it names what it finds, and it refuses rather than guesses, because one hub is one
issuer is one VeriFactu chain: it never writes over another identity.

The platform hub is its reserved slug, ``PLATFORM_HUB_SLUG`` (``erp``, in ``live.slugs``' reserved list, so no
business can ever take it and the SaaS's normal sign-up never creates it), and a row of the registry
(``is_platform``) with a database of its own, as every business: with ``--execute``, a missing one is made as a sign-up
is (``base.services.provisioning.platform_hub_register``, then ``base.tenancy.provision``), never as a business of the
SaaS's. Then, inside that database, it gives the hub its issuer, ERPlora's tax identity from ``PLATFORM_ISSUER_*``
(``invoice.issuer.update``), and pins VeriFactu to the deployment's environment (``verifactu.config.follow_deployment``;
prod: production, pre: testing), always through their operations, as the system on that slug. Invoicing and
VeriFactu are always active on it.

A row already there is never made twice, whatever its name: one under the name it had before (``erplora``,
``PLATFORM_HUB_FORMER_SLUG``) keeps it and works under it, and ``--rename`` gives it ``PLATFORM_HUB_SLUG`` as any business
changes its address (``base.hub.platform_rename``): its people, who came in and its apps go with it, the sessions opened
under the former name end, and its id and its database stay. Run with ``PLATFORM_HUB_SLUG`` set to the former name,
``--rename`` undoes it. It is a step of its own, for when every task runs a release that knows both names and
erplora.com's gateway takes both (the hub is named to it by its slug, and a record it refuses is not sent again by
itself).

In AWS it runs once per environment as a one-off ECS task of the ``worker`` family, which has the migrator's credentials
to make the database (WORKBOOK of invoice; runbook ``knowledge/wiki/runbooks/cut-shared-hubs-prod.md``). The command
makes the database itself; a row an older run left due may be the worker's to finish then, and it waits for it.
"""

import time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from live.context import Scope, system_context
from live.errors import OperationError
from live.operations import get as get_operation

from base.registry import REGISTRY_SCOPE
from base.services import platform_hub, provisioning
from base.tenancy import provision
from base.tenancy.context import use_control, use_hub

ISSUER_SETTINGS = {
    "legal_name": "PLATFORM_ISSUER_LEGAL_NAME",
    "tax_id": "PLATFORM_ISSUER_TAX_ID",
    "address": "PLATFORM_ISSUER_ADDRESS",
    "postal_code": "PLATFORM_ISSUER_POSTAL_CODE",
    "city": "PLATFORM_ISSUER_CITY",
    "province": "PLATFORM_ISSUER_PROVINCE",
    "country": "PLATFORM_ISSUER_COUNTRY",
}
REQUIRED = ("legal_name", "tax_id", "address")


#: How long the command waits for the worker to finish the platform hub's database it took first, and how often it
#: looks.
WAIT_FOR_THE_WORKER_SECONDS = 180
WAIT_STEP_SECONDS = 2
wait = time.sleep


class Command(BaseCommand):
    help = (
        "Bring up ERPlora's own hub (its issuer and VeriFactu's environment). Idempotent; a dry run unless "
        "--execute is given."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--execute",
            action="store_true",
            help="Write. Without it the command only says what it would do.",
        )
        parser.add_argument(
            "--rename",
            action="store_true",
            help="Give its row the name PLATFORM_HUB_SLUG, if it still has the one before. Only once erplora.com's "
            "gateway takes its records under both.",
        )

    def handle(self, *args, execute: bool = False, rename: bool = False, **options):
        slug = settings.PLATFORM_HUB_SLUG
        hub = self._found(slug)
        if hub is None or hub.status != hub.Status.READY:
            if not execute:
                self.stdout.write(f"ERPlora's own hub: {slug} ({settings.ERPLORA_ENVIRONMENT})")
                self.stdout.write("Dry run: nothing is written without --execute.")
                self.stdout.write("- would make its registry row and its own database, then set its issuer")
                return None
            hub = self._made(slug)
        if hub.slug != slug:
            hub = self._named(hub, slug, execute=execute, rename=rename)
        self.stdout.write(f"- the platform hub works on its own database {hub.db_name}")
        self._language(hub, execute=execute)
        with use_hub(hub):
            return self._handle(hub, execute=execute)

    def _language(self, hub, *, execute: bool) -> None:
        """Its business's language, ``PLATFORM_HUB_LANGUAGE``, on its row: erplora.com never sends it one."""
        language = settings.PLATFORM_HUB_LANGUAGE
        if hub.language == language:
            self.stdout.write(f"- its business's language: {language}")
        elif not execute:
            self.stdout.write(f"- would set its business's language to {language}")
        else:
            with use_control():
                platform_hub.platform_hub_language(hub.pk)
            self.stdout.write(f"- its business's language set to {language}")

    def _found(self, slug: str):
        """Its row, whatever its name; ``None`` without one."""
        with use_control():
            found = platform_hub.platform_rows()
            taken = provisioning.registry_row_by_slug(slug)
        if len(found) > 1:
            rows = ", ".join(hub.slug for hub in found)
            raise CommandError(f"The registry has more than one platform hub ({rows}): nothing was written.")
        if taken is not None and not taken.is_platform:
            raise CommandError(f"The row {slug} of the registry is no platform hub's: nothing was written.")
        return found[0] if found else None

    def _named(self, hub, slug: str, *, execute: bool, rename: bool):
        """Its row under ``slug`` with ``--rename``; as it is, and says so, without it."""
        if not rename:
            self.stdout.write(f"- its row is still named {hub.slug}: --rename names it {slug}")
            return hub
        if not execute:
            self.stdout.write(f"- would rename its row from {hub.slug} to {slug}")
            return hub
        self._call(system_context(REGISTRY_SCOPE), "base.hub.platform_rename", {"id": str(hub.pk)})
        self.stdout.write(f"- its row was renamed from {hub.slug} to {slug}, what is kept under it along with it")
        with use_control():
            return provisioning.registry_row(hub.pk)

    def _made(self, slug: str):
        """Its row (``is_platform``) and its own database, made now as a sign-up's (the SaaS is not told)."""
        with use_control():
            hub = provisioning.platform_hub_register(slug)
        if hub.status != hub.Status.READY and not provision.provision(hub, tell_saas=False):
            # Its lease is someone else's (the worker took a row an older run left due): its database is being made.
            waited = 0
            while waited < WAIT_FOR_THE_WORKER_SECONDS:
                with use_control():
                    found = provisioning.registry_row(hub.id)
                if found.status == found.Status.READY or found.status == found.Status.FAILED:
                    break
                wait(WAIT_STEP_SECONDS)
                waited += WAIT_STEP_SECONDS
        with use_control():
            found = provisioning.registry_row(hub.id)
        if found.status != found.Status.READY:
            raise CommandError(
                f"The platform hub's database could not be made ({found.status}: {found.last_error or '-'}); run it "
                "again. Nothing else was written."
            )
        return found

    def _handle(self, hub, *, execute: bool):
        ctx = system_context(Scope("host", hub.slug))
        wanted = {
            field: str(getattr(settings, name, "")).strip()
            for field, name in ISSUER_SETTINGS.items()
        }
        missing = [ISSUER_SETTINGS[field] for field in REQUIRED if not wanted[field]]
        if missing:
            raise CommandError(
                f"Set {', '.join(missing)}: the platform hub's issuer. Nothing was written."
            )
        # What ``verifactu.config.follow_deployment`` pins on a new hub (``queries.route.production_open``): production
        # only on the prod deployment once ERPlora opens real filing there.
        environment = (
            "production"
            if settings.ERPLORA_ENVIRONMENT == "prod"
            and settings.VERIFACTU_PRODUCTION_ENABLED
            else "testing"
        )
        self.stdout.write(
            f"ERPlora's own hub: {hub.slug} ({settings.ERPLORA_ENVIRONMENT})"
        )
        if not execute:
            self.stdout.write("Dry run: nothing is written without --execute.")
        current = self._call(ctx, "invoice.issuer.get", {})
        if current.configured and current.tax_id != wanted["tax_id"]:
            raise CommandError(
                f"The database already has another issuer, {current.legal_name} ({current.tax_id}): one issuer is "
                "one VeriFactu chain, so it is never overwritten. Nothing was written."
            )
        if current.configured:
            self.stdout.write(
                f"- issuer found: {current.legal_name} ({current.tax_id})"
            )
        elif execute:
            self._call(ctx, "invoice.issuer.update", wanted)
            self.stdout.write(
                f"- issuer set: {wanted['legal_name']} ({wanted['tax_id']})"
            )
        else:
            self.stdout.write(
                f"- would set the issuer {wanted['legal_name']} ({wanted['tax_id']})"
            )
        if execute:
            config = self._call(ctx, "verifactu.config.follow_deployment", {})
            self.stdout.write(
                f"- VeriFactu files in {config.environment}, route {config.route}"
            )
            health = self._call(ctx, "invoice.invoice.platform_health", {})
            if health.ready:
                self.stdout.write(
                    self.style.SUCCESS("- ready to issue ERPlora's invoices")
                )
            else:
                self.stdout.write(self.style.WARNING(f"- not ready: {health.detail}"))
        else:
            self.stdout.write(f"- would pin VeriFactu to {environment}")
        self.stdout.write("- Invoicing and VeriFactu: always active on it")
        if settings.ERPLORA_ENVIRONMENT == "prod":
            self.stdout.write(self.style.MIGRATE_HEADING("Before a single real record"))
            self.stdout.write(
                "  - VeriFactu files in production only with VERIFACTU_PRODUCTION_ENABLED=true, under Ioan's "
                "supervision;"
            )
            self.stdout.write(
                "  - the SaaS posts invoices only with PLATFORM_INVOICING_ENABLED=true;"
            )
            self.stdout.write(
                "  - its gateway presents with ERPlora's seal (FISCAL_SEAL_CURRENT_*), under Ioan's supervision."
            )

    def _call(self, ctx, name: str, payload: dict):
        op = get_operation(name)
        try:
            return op(ctx, op.input.model_validate(payload))
        except OperationError as refused:
            raise CommandError(
                f"{name}: {refused.message} ({refused.code}). Nothing more was written."
            ) from None
