"""The records, with support's actions on what is not registered yet and why each one waits, and what was written
down about them: the audit trail and the AEAT's last photo."""

from contextvars import ContextVar
from decimal import Decimal

from babel.numbers import format_decimal
from django.contrib import admin, messages
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, npgettext_lazy
from live.context import Scope

from apps.verifactu.admin.support import ReadOnlyAdmin, SupportActions, _staff_context, said_with_counts
from apps.verifactu.models.aeat_records import AeatRecord
from apps.verifactu.models.audit import Event
from apps.verifactu.models.records import Record, wait_reason_text
from apps.verifactu.queries.route import config_row, waiting_of

RESEND = _("Resend to the AEAT")
#: A notice that joins several counts says each one in its own singular or plural: «1 aceptado, 2 rechazados», never one
#: plural for the whole sentence.
RESENT = _("Resend finished: %(accepted)s, %(rejected)s, %(waiting)s.")
RESENT_COUNTS = {
    "accepted": npgettext_lazy(
        "verifactu records", "%(count)s accepted", "%(count)s accepted", "count"
    ),
    "rejected": npgettext_lazy(
        "verifactu records", "%(count)s rejected", "%(count)s rejected", "count"
    ),
    "waiting": npgettext_lazy(
        "verifactu records", "%(count)s still waiting", "%(count)s still waiting", "count"
    ),
}
RESCHEDULE = _("Reschedule: send with the next pass")
#: A count says itself in the singular or the plural: «1 record goes out», never «record(s)».
RESCHEDULED = ngettext_lazy(
    "Rescheduled: %(count)s record goes out with the next pass.",
    "Rescheduled: %(count)s records go out with the next pass.",
    "count",
)
ASK_THE_AEAT = _("Ask the AEAT (out of the queue if it already has it)")
ASKED = _("Asked the AEAT: %(held)s, %(missing)s.")
ASKED_COUNTS = {
    "held": npgettext_lazy(
        "verifactu records",
        "%(count)s already registered (out of the queue)",
        "%(count)s already registered (out of the queue)",
        "count",
    ),
    "missing": npgettext_lazy(
        "verifactu records",
        "%(count)s not in the AEAT (still in the queue)",
        "%(count)s not in the AEAT (still in the queue)",
        "count",
    ),
}
CORRECT_REJECTION = _("Correct a rejection with a new record")
CORRECTED = ngettext_lazy(
    "Corrected: %(count)s new record in the queue.",
    "Corrected: %(count)s new records in the queue.",
    "count",
)
ONLY_REJECTED_REGISTERED = _(
    "only a record the AEAT rejected is corrected here; this one is registered."
)
ONLY_REJECTED_QUEUED = _(
    "only a record the AEAT rejected is corrected here; this one is still in the queue."
)
WHY_WAITING = _("Why it is not in the AEAT yet")
INVOICE_PART = _("Invoice")
CHAIN_PART = _("Hash chain")
AEAT_PART = _("AEAT response")
METADATA_PART = _("Metadata")


#: The hub chosen in the admin session while a record's page is drawn: ``why_waiting`` gets no request, and why a
#: record waits depends on whose hub it is (ERPlora's own files ERPlora's records without an authorisation).
_drawn_for: ContextVar[Scope | None] = ContextVar("verifactu_admin_drawn_for", default=None)


class WaitReasonFilter(admin.SimpleListFilter):
    """Why the records wait, in the reader's language; only the reasons some record has."""

    title = Record._meta.get_field("wait_reason").verbose_name
    parameter_name = "wait_reason"

    def lookups(self, request, model_admin):
        codes = (
            model_admin.get_queryset(request)
            .exclude(wait_reason="")
            .order_by("wait_reason")
            .values_list("wait_reason", flat=True)
            .distinct()
        )
        return [(code, wait_reason_text(code, "…", "…")) for code in codes]

    def queryset(self, request, queryset):
        if self.value():
            return queryset.filter(wait_reason=self.value())
        return queryset


@admin.register(Record)
class RecordAdmin(SupportActions, ReadOnlyAdmin):
    list_display = (
        "sequence",
        "invoice_number",
        "issue_date",
        "record_type",
        "issuer_nif",
        "total",
        "environment",
        "status",
        "csv",
    )
    list_filter = (
        "status",
        WaitReasonFilter,
        "record_type",
        "invoice_type",
        "environment",
    )
    search_fields = (
        "invoice_number",
        "issuer_nif",
        "issuer_name",
        "fingerprint",
        "csv",
    )
    date_hierarchy = "issue_date"
    fieldsets = (
        (
            INVOICE_PART,
            {
                "fields": (
                    "record_type",
                    "environment",
                    "issuer_nif",
                    "issuer_name",
                    "sequence",
                    "invoice",
                    "invoice_number",
                    "issue_date",
                    "operation_date",
                    "invoice_type",
                    "rectification_kind",
                    "rectified",
                    "substituted",
                    "description",
                    "recipient_name",
                    "recipient_tax_id",
                    "recipient_country",
                    "recipient_id_type",
                    "tax_breakdown",
                    "base_amount",
                    "tax_amount",
                    "total_amount",
                    "correction",
                    "previous_rejection",
                    "corrects",
                    "cancels",
                )
            },
        ),
        (
            CHAIN_PART,
            {
                "fields": (
                    "previous_record",
                    "previous_issuer_nif",
                    "previous_number",
                    "previous_issue_date",
                    "previous_fingerprint",
                    "generated_at",
                    "generated_on",
                    "fingerprint",
                    "qr_url",
                )
            },
        ),
        (
            AEAT_PART,
            {
                "fields": (
                    "status",
                    "why_waiting",
                    "attempts",
                    "next_attempt_at",
                    "wait_reason",
                    "wait_detail",
                    "transmitted_at",
                    "transmission_id",
                    "envelope_digest",
                    "incident",
                    "csv",
                    "aeat_code",
                    "aeat_message",
                )
            },
        ),
        (
            Record._meta.get_field("xml").verbose_name,
            {"fields": ("xml", "xml_built_at"), "classes": ("collapse",)},
        ),
        (
            METADATA_PART,
            {
                "fields": ("id", "created_at", "created_by", "updated_at"),
                "classes": ("collapse",),
            },
        ),
    )
    actions = ["resend_to_aeat", "reschedule", "ask_the_aeat", "correct_rejection"]

    def get_readonly_fields(self, request, obj=None) -> tuple:
        return (*super().get_readonly_fields(request, obj), "why_waiting")

    def change_view(self, request, object_id, form_url="", extra_context=None):
        """The page drawn for the hub chosen in the session (``why_waiting``), before the choice is forgotten."""
        ctx = _staff_context(request)
        token = _drawn_for.set(ctx.scope if ctx else None)
        try:
            response = super().change_view(request, object_id, form_url, extra_context)
            if hasattr(response, "render"):
                response.render()
            return response
        finally:
            _drawn_for.reset(token)

    @admin.display(
        description=Record._meta.get_field("total_amount").verbose_name,
        ordering="total_amount",
    )
    def total(self, record: Record) -> str | None:
        if record.total_amount is None:
            return None
        # Thousands always grouped with the screens' marks («1.234,56 €»): Django's Spanish format
        # groups with a space.
        locale = translation.to_locale(translation.get_language() or "en")
        return f"{format_decimal(Decimal(record.total_amount) / 100, format='#,##0.00', locale=locale)} €"

    @admin.display(description=WHY_WAITING)
    def why_waiting(self, record: Record) -> str:
        reasons = waiting_of(record, config_row(), _drawn_for.get())
        return "; ".join(reason["message"] for reason in reasons) or "—"

    @admin.action(description=RESEND)
    def resend_to_aeat(self, request, queryset) -> None:
        """Sends each chosen chain now: ``verifactu.record.transmit`` on its latest chosen record carries the
        earlier ones of its chain, so each chain goes once."""
        ctx = self._context(request)
        if ctx is None:
            return
        totals = {"accepted": 0, "rejected": 0, "waiting": 0}
        sent_chains: set[tuple[str, str]] = set()
        ran = False
        for record in sorted(queryset, key=lambda item: item.sequence, reverse=True):
            chain = (record.issuer_nif, record.environment)
            if record.status in Record.UNSENT:
                if chain in sent_chains:
                    continue
                sent_chains.add(chain)
            out = self._attempt(
                request,
                ctx,
                record.invoice_number,
                "verifactu.record.transmit",
                record.id,
            )
            if out is None:
                continue
            ran = True
            totals["accepted"] += out.accepted + out.accepted_with_errors
            totals["rejected"] += out.rejected
            totals["waiting"] += out.waiting
            if out.reason:
                self.message_user(
                    request, f"{record.invoice_number}: {out.message}", messages.WARNING
                )
        if ran:
            clean = totals["rejected"] == totals["waiting"] == 0
            self.message_user(
                request,
                said_with_counts(RESENT, RESENT_COUNTS, totals),
                messages.SUCCESS if clean else messages.WARNING,
            )

    @admin.action(description=RESCHEDULE)
    def reschedule(self, request, queryset) -> None:
        """``verifactu.contingency.retry`` on each chosen record: out with the next pass, within the AEAT's wait."""
        ctx = self._context(request)
        if ctx is None:
            return
        count = 0
        for record in queryset.order_by("sequence"):
            out = self._attempt(
                request,
                ctx,
                record.invoice_number,
                "verifactu.contingency.retry",
                record.id,
            )
            count += out is not None
        if count:
            self.message_user(
                request, RESCHEDULED % {"count": count}, messages.SUCCESS
            )

    @admin.action(description=ASK_THE_AEAT)
    def ask_the_aeat(self, request, queryset) -> None:
        """``verifactu.record.reconcile`` on each chosen record: it leaves the queue only if the AEAT holds it."""
        ctx = self._context(request)
        if ctx is None:
            return
        tally = {"held": 0, "missing": 0}
        for record in queryset.order_by("sequence"):
            out = self._attempt(
                request,
                ctx,
                record.invoice_number,
                "verifactu.record.reconcile",
                record.id,
            )
            if out is not None:
                tally["held" if out.held else "missing"] += 1
        if tally["held"] or tally["missing"]:
            self.message_user(
                request,
                said_with_counts(ASKED, ASKED_COUNTS, tally),
                messages.WARNING if tally["missing"] else messages.SUCCESS,
            )

    @admin.action(description=CORRECT_REJECTION)
    def correct_rejection(self, request, queryset) -> None:
        """``verifactu.record.correct`` on each chosen rejection: a new record enters the queue, the rejected one stays;
        a registered record is never corrected from here."""
        ctx = self._context(request)
        if ctx is None:
            return
        count = 0
        for record in queryset.order_by("sequence"):
            if record.status != Record.Status.REJECTED:
                why = (
                    ONLY_REJECTED_QUEUED
                    if record.status in Record.UNSENT
                    else ONLY_REJECTED_REGISTERED
                )
                self.message_user(
                    request, f"{record.invoice_number}: {why}", messages.WARNING
                )
                continue
            out = self._attempt(
                request,
                ctx,
                record.invoice_number,
                "verifactu.record.correct",
                record.id,
            )
            count += out is not None
        if count:
            self.message_user(
                request, CORRECTED % {"count": count}, messages.SUCCESS
            )


@admin.register(Event)
class EventAdmin(ReadOnlyAdmin):
    list_display = ("created_at", "kind", "severity", "message_key", "record", "actor")
    list_filter = ("kind", "severity")
    search_fields = ("search_text",)


@admin.register(AeatRecord)
class AeatRecordAdmin(ReadOnlyAdmin):
    list_display = (
        "invoice_number",
        "issuer_nif",
        "environment",
        "state",
        "generated_on",
        "queried_at",
    )
    list_filter = ("environment",)
    search_fields = ("invoice_number", "issuer_nif")
