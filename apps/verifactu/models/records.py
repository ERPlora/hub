"""A billing record (alta or anulación), sealed once and never edited in its fiscal data or its XML; its status,
answer and attempts move. The records that are not in the AEAT yet are the queue: how long one waits after a
failed send, and why it waits."""

import datetime as dt

from django.core.serializers.json import DjangoJSONEncoder
from django.db import models
from django.db.models import Q
from django.db.models.functions import Length
from django.db.models.lookups import Exact
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.verifactu.models.config import (
    ACTOR_MAX_LENGTH,
    FINGERPRINT_LENGTH,
    NIF_MAX_LENGTH,
    NUMBER_MAX_LENGTH,
    Environment,
)


#: The first wait after a failed send, doubled each time up to an hour (5, 10, 20, 40, 60, 60…).
FIRST_WAIT_MINUTES = 5
MAX_WAIT_MINUTES = 60


def backoff(attempts: int) -> dt.timedelta:
    """How long a record waits after its ``attempts``-th failed send."""
    return dt.timedelta(
        minutes=min(FIRST_WAIT_MINUTES * 2 ** max(attempts - 1, 0), MAX_WAIT_MINUTES)
    )


class Record(UUIDModel):
    class Type(models.TextChoices):
        ALTA = "alta", pgettext_lazy("verifactu record type", "Registration")
        ANULACION = "anulacion", pgettext_lazy("verifactu record type", "Cancellation")

    class Status(models.TextChoices):
        PENDING = "pending", pgettext_lazy("verifactu status", "Pending")
        SENT = "sent", pgettext_lazy("verifactu status", "Sent, no answer")
        ACCEPTED = "accepted", pgettext_lazy("verifactu status", "Accepted")
        ACCEPTED_WITH_ERRORS = (
            "accepted_with_errors",
            pgettext_lazy("verifactu status", "Accepted with errors"),
        )
        REJECTED = "rejected", pgettext_lazy("verifactu status", "Rejected")

    Environment = Environment
    #: The queue: not in the AEAT yet.
    UNSENT = ("pending", "sent")
    #: Registered by the AEAT.
    IN_AEAT = ("accepted", "accepted_with_errors")

    record_type = models.CharField(_("record type"), max_length=9, choices=Type.choices)
    environment = models.CharField(
        _("environment"), max_length=10, choices=Environment.choices
    )
    issuer_nif = models.CharField(_("issuer tax ID"), max_length=NIF_MAX_LENGTH)
    issuer_name = models.CharField(_("issuer name"), max_length=200)
    sequence = models.PositiveIntegerField(_("sequence"))
    invoice = models.ForeignKey(
        "invoice.Invoice",
        on_delete=models.PROTECT,
        related_name="+",
        verbose_name=_("invoice"),
    )
    # The invoice's figures as declared: a copy, never edited.
    invoice_number = models.CharField(_("invoice number"), max_length=NUMBER_MAX_LENGTH)
    issue_date = models.DateField(pgettext_lazy("verifactu record", "issue date"))
    operation_date = models.DateField(_("operation date"), null=True, blank=True)
    invoice_type = models.CharField(_("invoice type"), max_length=2, blank=True)
    rectification_kind = models.CharField(
        pgettext_lazy("verifactu record", "rectification kind"), max_length=1, blank=True
    )
    # [{"issuer_nif", "number", "issue_date"}]
    rectified = models.JSONField(
        _("rectified invoices"), default=list, blank=True, encoder=DjangoJSONEncoder
    )
    substituted = models.JSONField(
        _("replaced invoices"), default=list, blank=True, encoder=DjangoJSONEncoder
    )
    description = models.CharField(_("description"), max_length=500, blank=True)
    recipient_name = models.CharField(_("customer name"), max_length=200, blank=True)
    recipient_tax_id = models.CharField(
        _("customer tax ID"), max_length=NIF_MAX_LENGTH, blank=True
    )
    recipient_country = models.CharField(
        _("customer country"), max_length=2, blank=True
    )
    recipient_id_type = models.CharField(
        _("customer document type"), max_length=2, blank=True
    )
    tax_breakdown = models.JSONField(
        pgettext_lazy("verifactu record", "tax breakdown"), default=list, blank=True, encoder=DjangoJSONEncoder
    )
    base_amount = models.BigIntegerField(_("taxable base"), null=True, blank=True)
    tax_amount = models.BigIntegerField(pgettext_lazy("verifactu record", "tax"), null=True, blank=True)
    total_amount = models.BigIntegerField(_("total"), null=True, blank=True)
    # Subsanación (VERIFACTU-F24) and the anulación's target (VERIFACTU-F30).
    correction = models.BooleanField(pgettext_lazy("verifactu record", "correction"), default=False)
    previous_rejection = models.CharField(
        _("previous rejection"), max_length=1, blank=True
    )
    corrects = models.ForeignKey(
        "self",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="corrections",
        verbose_name=_("corrects"),
    )
    cancels = models.ForeignKey(
        "self",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="cancellations",
        verbose_name=_("cancels"),
    )
    # The chain: what Encadenamiento names (empty fingerprint = the first record of the chain); the previous
    # record when there was one (none after an anchor).
    previous_record = models.ForeignKey(
        "self",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("previous record"),
    )
    previous_issuer_nif = models.CharField(
        _("previous issuer"), max_length=NIF_MAX_LENGTH, blank=True
    )
    previous_number = models.CharField(
        _("previous invoice"), max_length=NUMBER_MAX_LENGTH, blank=True
    )
    previous_issue_date = models.DateField(
        _("previous invoice date"), null=True, blank=True
    )
    previous_fingerprint = models.CharField(
        _("previous fingerprint"), max_length=FINGERPRINT_LENGTH, blank=True
    )
    # FechaHoraHusoGenRegistro exactly as it entered the fingerprint, and the same moment to sort by.
    generated_at = models.CharField(_("generated at"), max_length=32)
    generated_on = models.DateTimeField(_("generated on"))
    fingerprint = models.CharField(_("fingerprint"), max_length=FINGERPRINT_LENGTH)
    qr_url = models.CharField(_("QR link"), max_length=400)
    # The record element (RegistroAlta / RegistroAnulacion), frozen once built.
    xml = models.TextField(_("XML"), blank=True)
    xml_built_at = models.DateTimeField(_("XML built at"), null=True, blank=True)
    status = models.CharField(
        _("status"), max_length=20, choices=Status.choices, default=Status.PENDING
    )
    attempts = models.PositiveIntegerField(_("attempts"), default=0)
    next_attempt_at = models.DateTimeField(_("next attempt"), default=timezone.now)
    wait_reason = models.CharField(_("waiting because"), max_length=40, blank=True)
    wait_detail = models.CharField(_("waiting detail"), max_length=500, blank=True)
    transmitted_at = models.DateTimeField(_("sent at"), null=True, blank=True)
    transmission_id = models.UUIDField(_("transmission ID"), null=True, blank=True)
    envelope_digest = models.CharField(
        _("envelope digest (SHA-256)"), max_length=64, blank=True
    )
    incident = models.BooleanField(_("sent as late (incident)"), default=False)
    csv = models.CharField(_("CSV"), max_length=64, blank=True)
    aeat_code = models.CharField(_("response code"), max_length=16, blank=True)
    aeat_message = models.CharField(_("response message"), max_length=1000, blank=True)
    created_at = models.DateTimeField(_("created at"), default=timezone.now)
    created_by = models.CharField(
        _("created by"), max_length=ACTOR_MAX_LENGTH, blank=True
    )
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("record")
        verbose_name_plural = _("records")
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(
                fields=["-created_at", "-id"], name="verifactu_record_recent_idx"
            ),
            models.Index(
                fields=["status", "next_attempt_at"], name="verifactu_record_queue_idx"
            ),
            models.Index(
                fields=["issuer_nif", "environment", "sequence"],
                name="verifactu_record_chain_idx",
            ),
            models.Index(fields=["invoice_number"], name="verifactu_record_number_idx"),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["issuer_nif", "environment", "sequence"],
                name="verifactu_record_sequence_in_chain",
            ),
            models.UniqueConstraint(
                fields=["invoice", "environment"],
                condition=Q(record_type="alta", correction=False),
                name="verifactu_record_one_alta_per_invoice",
            ),
            models.CheckConstraint(
                condition=Q(
                    status__in=[
                        "pending",
                        "sent",
                        "accepted",
                        "accepted_with_errors",
                        "rejected",
                    ]
                ),
                name="verifactu_record_status",
            ),
            models.CheckConstraint(
                condition=(
                    Q(record_type="alta")
                    & Q(
                        base_amount__isnull=False,
                        tax_amount__isnull=False,
                        total_amount__isnull=False,
                    )
                    & ~Q(invoice_type="")
                )
                | (
                    Q(record_type="anulacion")
                    & Q(
                        base_amount__isnull=True,
                        tax_amount__isnull=True,
                        total_amount__isnull=True,
                    )
                ),
                name="verifactu_record_amounts_by_type",
            ),
            models.CheckConstraint(
                condition=Exact(Length("fingerprint"), FINGERPRINT_LENGTH),
                name="verifactu_record_fingerprint_length",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.invoice_number} (#{self.sequence}, {self.environment})"


#: The reasons a record waits (VERIFACTU-F17) and those that keep a business from going live (VERIFACTU-F08), by
#: code; ``%(reason)s`` (a refusal of the gateway), ``%(aeat_message)s`` and ``%(at)s`` where they apply.
WAIT_REASONS = {
    "gateway_unavailable": _("ERPlora's sending gateway is not configured on this server"),
    "production_closed": _("ERPlora has not opened real filing with the AEAT on this server yet"),
    "own_certificate_missing": _("your own certificate is not loaded or has expired"),
    "own_certificate_unreadable": _("your own certificate cannot be opened on this server: upload it again"),
    "own_certificate_untested": _(
        "the AEAT's test environment has not accepted your own certificate yet: it is tried with the next record "
        "that goes out in testing"
    ),
    "own_certificate_rejected": _("the AEAT's test environment refused your own certificate: upload another one"),
    "representation_not_approved": _("ERPlora still has to approve your signed authorisation to file for you"),
    "own_certificate_required": _("ERPlora does not file on behalf of businesses for now: use your own certificate"),
    "go_live_forbidden": _("this is a demo business: it always files in the AEAT's test environment"),
    "outside_spain": _(
        "this business is not in Spain: VeriFactu is only for businesses in Spain, so nothing is sent to the AEAT"
    ),
    "hub_not_active": _("your ERPlora account has a pending payment or is suspended"),
    "hub_unregistered": _("ERPlora has not linked this business to its account on this server yet"),
    "aeat_wait": _("the AEAT asked to wait until %(at)s"),
    "unreachable": _("the gateway or the AEAT could not be reached"),
    "refused": _(
        "ERPlora's gateway could not present it (%(reason)s); it is not sent again by itself until the "
        "configuration changes or it is sent by hand"
    ),
    "unknown": _("the submission left and no answer came back; it is sent again, declared as late"),
    "aeat_fault": _("the AEAT refused the whole submission and it is tried again (%(aeat_message)s)"),
    "xml_invalid": _("its XML does not pass the AEAT's schema: ERPlora's support has to look at it"),
}


#: What a refusal of ERPlora's gateway means, by the code of its contract, said in place of the SaaS's own English
#: message, which only the server's log keeps.
GATEWAY_REFUSALS = {
    "hub_unknown": _("ERPlora does not recognise this business: contact ERPlora's support"),
    "representation_not_approved": WAIT_REASONS["representation_not_approved"],
    "nif_mismatch": _(
        "the tax ID on the record is not one ERPlora can present for this business: check the issuer's tax ID in "
        "VeriFactu's settings"
    ),
    "no_seal": _("ERPlora's seal is not ready to file on this server: contact ERPlora's support"),
    "no_certificate": _("your own certificate did not reach the gateway: upload it again"),
    "certificate_invalid": _(
        "your own certificate does not open, has expired or is not accepted to connect to the AEAT: upload another one"
    ),
    "environment_not_allowed": _("this server only files in the AEAT's test environment"),
    "payload_too_large": _("the submission is larger than the gateway takes: contact ERPlora's support"),
    "invalid_payload": _("the gateway did not take the submission as it was sent: contact ERPlora's support"),
}
#: A refusal whose code the Hub does not know yet.
GATEWAY_REFUSED_UNKNOWN = _("for a reason the Hub does not know yet: contact ERPlora's support")


def gateway_refusal_text(detail: str) -> str:
    """A refusal kept as ``code: message``, in the active language: its own sentence, or a general one."""
    known = GATEWAY_REFUSALS.get(detail.split(":", 1)[0].strip())
    return str(GATEWAY_REFUSED_UNKNOWN if known is None else known)


def wait_reason_text(code: str, detail: str = "", at: str = "") -> str:
    """The reason ``code`` in the active language. Of what was kept with it (``detail``) only the AEAT's own code and
    words reach the sentence, as it wrote them: they are what its list of errors is searched by."""
    template = WAIT_REASONS.get(code)
    if template is None:
        return code
    aeat_message = detail if code == "aeat_fault" else ""
    return str(template) % {"reason": gateway_refusal_text(detail), "aeat_message": aeat_message, "at": at}
