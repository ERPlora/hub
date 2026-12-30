"""The head of each chain and the queue's control row, one of each per ``(issuer NIF, environment)``.

- ``Chain``: the last sequence and the last record's fingerprint, number and date. Sealing a record locks it.
- ``SendControl``: ``next_send_at`` (the AEAT's ``TiempoEsperaEnvio``) and the send's turn (its lock, ``SKIP LOCKED``,
  and its lease), apart from ``Chain`` so a send never holds the till."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel

from apps.verifactu.models.config import FINGERPRINT_LENGTH, NIF_MAX_LENGTH, NUMBER_MAX_LENGTH, Environment


class Chain(UUIDModel):
    """The head of the chain of one issuer in one environment."""

    issuer_nif = models.CharField(_("issuer tax ID"), max_length=NIF_MAX_LENGTH)
    environment = models.CharField(
        _("environment"), max_length=10, choices=Environment.choices
    )
    # The last sequence given; the next record takes sequence + 1.
    sequence = models.PositiveIntegerField(_("last sequence"), default=0)
    last_record = models.ForeignKey(
        "Record",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("last record"),
    )
    # What Encadenamiento/RegistroAnterior names: the last record's, or an anchor's (recovery, migration).
    last_issuer_nif = models.CharField(
        _("previous issuer"), max_length=NIF_MAX_LENGTH, blank=True
    )
    last_number = models.CharField(
        _("previous invoice"), max_length=NUMBER_MAX_LENGTH, blank=True
    )
    last_issue_date = models.DateField(
        _("previous invoice date"), null=True, blank=True
    )
    last_fingerprint = models.CharField(
        _("previous fingerprint"), max_length=FINGERPRINT_LENGTH, blank=True
    )
    anchored_at = models.DateTimeField(_("anchored at"), null=True, blank=True)
    anchor_source = models.CharField(_("anchor"), max_length=8, blank=True)
    validated_at = models.DateTimeField(_("validated at"), null=True, blank=True)
    validation_valid = models.BooleanField(_("chain intact"), null=True, blank=True)
    validation_total = models.PositiveIntegerField(_("records validated"), default=0)
    validation_first_invalid = models.PositiveIntegerField(
        _("first broken sequence"), null=True, blank=True
    )

    class Meta:
        verbose_name = _("chain")
        verbose_name_plural = _("chains")
        ordering = ["issuer_nif", "environment"]
        constraints = [
            models.UniqueConstraint(
                fields=["issuer_nif", "environment"],
                name="verifactu_chain_per_issuer_env",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.issuer_nif} ({self.environment})"


class SendControl(UUIDModel):
    """The queue's control row of one chain: when the AEAT lets it send again, and which sending has it now."""

    issuer_nif = models.CharField(_("issuer tax ID"), max_length=NIF_MAX_LENGTH)
    environment = models.CharField(
        _("environment"), max_length=10, choices=Environment.choices
    )
    next_send_at = models.DateTimeField(
        _("next send not before"), null=True, blank=True
    )
    wait_seconds = models.PositiveIntegerField(
        _("AEAT waiting time (s)"), null=True, blank=True
    )
    last_sent_at = models.DateTimeField(_("last sent at"), null=True, blank=True)
    # The sending that waits for the gateway now, and until when nobody else may take the chain.
    sending_id = models.UUIDField(_("sending under way"), null=True, blank=True)
    sending_until = models.DateTimeField(_("sending under way until"), null=True, blank=True)

    class Meta:
        verbose_name = _("send control")
        verbose_name_plural = _("send controls")
        ordering = ["issuer_nif", "environment"]
        constraints = [
            models.UniqueConstraint(
                fields=["issuer_nif", "environment"],
                name="verifactu_send_per_issuer_env",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.issuer_nif} ({self.environment})"
