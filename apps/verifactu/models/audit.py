"""The audit trail, its message composed in the reader's language from a key and its parameters."""

from django.core.serializers.json import DjangoJSONEncoder
from django.db import models
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.models import UUIDModel

from apps.verifactu.models.config import ACTOR_MAX_LENGTH, Environment
from apps.verifactu.models.records import Record, wait_reason_text


class Event(UUIDModel):
    class Kind(models.TextChoices):
        RECORD_CREATED = "record_created", _("Record created")
        DEFERRED = "deferred", _("Submission postponed")
        ACCEPTED = "accepted", _("Submission accepted")
        ACCEPTED_WITH_ERRORS = "accepted_with_errors", _("Accepted with errors")
        FAILED = "failed", _("Submission failed")
        QUEUE_PROCESSED = "queue_processed", _("Queue processed")
        QUEUE_RETRIED = "queue_retried", _("Record rescheduled")
        CHAIN_VALID = "chain_valid", _("Chain verified")
        CHAIN_BROKEN = "chain_broken", _("Chain broken")
        AEAT_QUERIED = "aeat_queried", _("AEAT query")
        CHAIN_RECOVERED = "chain_recovered", _("Chain recovered")
        CONNECTION_TEST = "connection_test", _("Connection test")
        CONFIG_CHANGED = "config_changed", _("Configuration changed")

    class Severity(models.TextChoices):
        DEBUG = "debug", _("Debug")
        INFO = "info", _("Info")
        WARNING = "warning", _("Warning")
        ERROR = "error", _("Error")
        CRITICAL = "critical", _("Critical")

    kind = models.CharField(_("type"), max_length=24, choices=Kind.choices)
    severity = models.CharField(
        _("severity"), max_length=8, choices=Severity.choices, default=Severity.INFO
    )
    message_key = models.CharField(_("message key"), max_length=48)
    params = models.JSONField(
        _("parameters"), default=dict, blank=True, encoder=DjangoJSONEncoder
    )
    record = models.ForeignKey(
        Record,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="events",
        verbose_name=_("record"),
    )
    environment = models.CharField(_("environment"), max_length=10, blank=True)
    # The sentence in English and in Spanish, lower case: what «Search type or message…» looks in.
    search_text = models.TextField(_("search text"), blank=True)
    created_at = models.DateTimeField(_("when"), default=timezone.now)
    actor = models.CharField(_("actor"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = pgettext_lazy("verifactu event", "event")
        verbose_name_plural = _("events")
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["-created_at", "-id"], name="verifactu_event_recent_idx"
            )
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} · {self.created_at:%Y-%m-%d %H:%M}"

    def message(self) -> str:
        """The sentence in the active language."""
        template = EVENT_MESSAGES.get(self.message_key)
        if template is None:
            return self.message_key
        params = dict(self.params or {})
        if "environment" in params:
            params["environment"] = str(
                dict(Environment.choices).get(
                    params["environment"], params["environment"]
                )
            )
        if "status" in params:
            params["status_label"] = str(
                dict(Record.Status.choices).get(params["status"], params["status"])
            )
        if "reason" in params:
            params["why"] = wait_reason_text(
                params["reason"], params.get("detail", ""), params.get("at", "")
            )
        try:
            # Formatted as it is, not through ``str()``: a sentence with a count picks its singular or its plural from
            # the number in ``params``, and read before that it is empty.
            return str(template % params)
        except (KeyError, TypeError, ValueError):
            return str(template) or self.message_key

    def compose_search_text(self) -> str:
        """The sentence in both languages, lower case."""
        texts = []
        for language in ("en", "es"):
            with translation.override(language):
                texts.append(f"{self.get_kind_display()} {self.message()}")
        return " ".join(texts).lower()


#: The sentences of the audit trail, by key.
EVENT_MESSAGES = {
    "alta_sealed": _(
        "Registration record #%(sequence)s sealed for invoice %(invoice_number)s."
    ),
    "correction_sealed": _(
        "Correction record #%(sequence)s sealed for invoice %(invoice_number)s."
    ),
    "anulacion_sealed": _(
        "Cancellation record #%(sequence)s sealed for invoice %(invoice_number)s: %(reason_text)s"
    ),
    # A count says itself in the singular or the plural: «1 record accepted», never «record(s)».
    "deferred": ngettext_lazy(
        "Not sent to the AEAT yet (%(count)s record): %(why)s.",
        "Not sent to the AEAT yet (%(count)s records): %(why)s.",
        "count",
    ),
    "accepted": ngettext_lazy(
        "AEAT (%(environment)s): %(count)s record accepted, CSV %(csv)s.",
        "AEAT (%(environment)s): %(count)s records accepted, CSV %(csv)s.",
        "count",
    ),
    "accepted_with_errors": _(
        "Invoice %(invoice_number)s accepted with errors by the AEAT (%(code)s): %(message)s"
    ),
    "rejected": _(
        "Invoice %(invoice_number)s rejected by the AEAT (%(code)s): %(message)s"
    ),
    "queue_processed": _(
        "Queue processed. Sent: %(sent)s · accepted: %(accepted)s · rejected: %(rejected)s · waiting: %(waiting)s."
    ),
    "queue_retried": _("Invoice %(invoice_number)s goes out with the next pass."),
    "record_reconciled": _(
        "Invoice %(invoice_number)s was already in the AEAT (%(status_label)s): out of the queue."
    ),
    "chain_valid": ngettext_lazy(
        "Fingerprint chain intact: %(total)s record with its SHA-256 chaining verified (%(issuer_nif)s). "
        "Amounts are not re-audited.",
        "Fingerprint chain intact: %(total)s records with their SHA-256 chaining verified (%(issuer_nif)s). "
        "Amounts are not re-audited.",
        "total",
    ),
    "chain_broken": _(
        "Fingerprint chain BROKEN at sequence %(first_invalid_sequence)s (%(issuer_nif)s)."
    ),
    "aeat_queried": ngettext_lazy(
        "AEAT query: %(count)s record retrieved for %(issuer_nif)s.",
        "AEAT query: %(count)s records retrieved for %(issuer_nif)s.",
        "count",
    ),
    "chain_recovered_from_aeat": ngettext_lazy(
        "Chain recovered from the AEAT for %(issuer_nif)s: it continues after invoice %(invoice_number)s "
        "(%(found)s record found).",
        "Chain recovered from the AEAT for %(issuer_nif)s: it continues after invoice %(invoice_number)s "
        "(%(found)s records found).",
        "found",
    ),
    "chain_continued_manually": _("Chain continued manually for %(issuer_nif)s after invoice %(invoice_number)s."),
    "connection_ok": _("Connection test (%(environment)s): this business can send."),
    "connection_blocked": _("Connection test (%(environment)s): it cannot send yet: %(why)s."),
    "certificate_uploaded": _(
        "Own certificate of %(holder)s (%(holder_tax_id)s) uploaded; it expires on %(expires_on)s."
    ),
    "certificate_removed": _("Own certificate of %(holder)s (%(holder_tax_id)s) removed."),
    # No longer written: the events already in the trail still read with it.
    "certificate_refused": _(
        "Own certificate of %(holder)s (%(holder_tax_id)s) no longer counts: no authority the AEAT recognises "
        "issued it. Upload a valid one."
    ),
    "certificate_accepted_by_aeat": _(
        "The AEAT's test environment accepted the own certificate of %(holder)s (%(holder_tax_id)s): the business "
        "can go live with it."
    ),
    "certificate_rejected_by_aeat": _(
        "The AEAT's test environment refused the own certificate of %(holder)s (%(holder_tax_id)s) (%(detail)s): "
        "upload another one."
    ),
    "certificate_not_verified_by_aeat": _(
        "The AEAT's test environment refused the own certificate of %(holder)s (%(holder_tax_id)s): it could not "
        "verify it (no authority it recognises issued it, it is not valid for this service or it has expired). Upload "
        "another one."
    ),
    "route_own": _("From now on you send with your own certificate."),
    "route_erplora": _("From now on ERPlora files on your behalf."),
    "went_live": _("The business went live: records go to the real AEAT."),
    "back_to_testing": _("The business went back to the AEAT's test environment."),
    "account_synced": _("Data received from your ERPlora account (version %(version)s)."),
    "representation_submitted": _("Representation authorisation no. %(version)s sent to ERPlora for review."),
    "representation_under_review": _("ERPlora is reviewing the representation authorisation."),
    "representation_approved": _("ERPlora approved the representation authorisation: it can file on your behalf."),
    "representation_returned": _("ERPlora returned the representation authorisation: %(note)s"),
    "representation_revoked": _("The representation authorisation was revoked."),
    "representation_none": _("ERPlora holds no signed representation authorisation for this business."),
    # The schema's own words stay in ``params`` for whoever fixes it; the sentence does not carry them.
    "xml_invalid": _("Invoice %(invoice_number)s cannot be sent: its XML does not pass the AEAT's schema."),
}
