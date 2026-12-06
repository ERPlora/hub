"""The business's configuration and its own certificate, and what every model of the app shares: the length of
its tax ID, number, «by whom» and fingerprint fields, and the environment.

- ``Config``: one row; the environment (testing or production), the route (ERPlora files, or the business's own
  certificate) and what the ERPlora account sends (the authorisation's state, the business's status).
- ``OwnCertificate``: one row at most; the business's own certificate, uploaded here (VERIFACTU-F02): its holder,
  kind and expiry, and the .p12 with its password sealed together (``certificates.seal``). The sealed blob is
  never shown: not in ``str``, the admin, the API nor the photo."""

from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel


NIF_MAX_LENGTH = 32
NUMBER_MAX_LENGTH = 60
ACTOR_MAX_LENGTH = 128
FINGERPRINT_LENGTH = 64


class Environment(models.TextChoices):
    TESTING = "testing", _("Testing (AEAT test)")
    PRODUCTION = "production", _("Production")


class Config(UUIDModel):
    Environment = Environment

    class Route(models.TextChoices):
        ERPLORA = "erplora", _("ERPlora files for you")
        OWN = "own", _("With my own certificate")

    class Representation(models.TextChoices):
        NONE = "none", _("Not signed")
        SUBMITTED = "submitted", _("Under review")
        APPROVED = "approved", _("Approved")
        RETURNED = "returned", _("Returned")
        REVOKED = "revoked", _("Revoked")

    class HubStatus(models.TextChoices):
        ACTIVE = "active", pgettext_lazy("verifactu business status", "Active")
        PAST_DUE = "past_due", _("Payment pending")
        SUSPENDED = "suspended", _("Suspended")

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    environment = models.CharField(
        _("environment"),
        max_length=10,
        choices=Environment.choices,
        default=Environment.TESTING,
    )
    route = models.CharField(
        _("sending route"), max_length=8, choices=Route.choices, default=Route.ERPLORA
    )
    production_since = models.DateTimeField(
        _("in production since"), null=True, blank=True
    )
    representation_status = models.CharField(
        _("representation"),
        max_length=10,
        choices=Representation.choices,
        default=Representation.NONE,
    )
    representation_updated_at = models.DateTimeField(
        _("representation updated at"), null=True, blank=True
    )
    representation_reason = models.CharField(
        _("representation note"), max_length=500, blank=True
    )
    # Retired: no plan gates production any more, so nothing reads nor writes it. The column stays until a later
    # contract step drops it: the tasks of the previous deployment still read it while the new one rolls out.
    live_paid = models.BooleanField(_("live option in the plan"), default=False)
    # From the ERPlora account's photo: the business's commercial status; going live needs it active
    # (``queries.route.live_problems``).
    hub_status = models.CharField(
        _("business status"),
        max_length=10,
        choices=HubStatus.choices,
        default=HubStatus.ACTIVE,
    )
    # The business's id in ERPlora (the SaaS's ``Hub.id``), told by the photo's path: where the signed authorisation
    # is sent (VERIFACTU-F05).
    hub_id = models.UUIDField(_("ERPlora business id"), null=True, blank=True)
    synced_version = models.BigIntegerField(_("synced version"), null=True, blank=True)
    synced_at = models.DateTimeField(_("synced at"), null=True, blank=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = models.CharField(
        _("updated by"), max_length=ACTOR_MAX_LENGTH, blank=True
    )

    class Meta:
        verbose_name = _("configuration")
        verbose_name_plural = _("configuration")
        constraints = [
            models.UniqueConstraint(
                fields=["singleton"], name="verifactu_config_single_row"
            ),
            models.CheckConstraint(
                condition=Q(singleton=True), name="verifactu_config_singleton"
            ),
        ]

    def __str__(self) -> str:
        return str(_("VeriFactu configuration"))


class OwnCertificate(UUIDModel):
    """The business's own certificate (VERIFACTU-F02): one at most, its material sealed (``certificates.seal``). Going
    live with it needs the AEAT's test environment to have accepted it (``aeat_proof``, VERIFACTU-F08)."""

    class Proof(models.TextChoices):
        UNTESTED = "untested", _("Not tested by the AEAT yet")
        ACCEPTED = "accepted", _("Accepted by the AEAT's test environment")
        REJECTED = "rejected", _("Refused by the AEAT's test environment")

    class Kind(models.TextChoices):
        SEAL = "seal", _("Electronic seal")
        REPRESENTATIVE = "representative", _("Representative of an entity")
        PERSONAL = "personal", _("Personal")
        UNKNOWN = "unknown", _("Other")

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    holder = models.CharField(_("holder"), max_length=200)
    holder_tax_id = models.CharField(_("holder's tax ID"), max_length=20)
    kind = models.CharField(_("kind"), max_length=14, choices=Kind.choices)
    expires_at = models.DateTimeField(_("expires at"))
    uploaded_at = models.DateTimeField(_("uploaded at"), default=timezone.now)
    uploaded_by = models.CharField(_("uploaded by"), max_length=ACTOR_MAX_LENGTH, blank=True)
    sealed_blob = models.BinaryField(_("sealed certificate"), editable=False)
    aeat_proof = models.CharField(
        _("AEAT test"), max_length=8, choices=Proof.choices, default=Proof.UNTESTED, db_default=Proof.UNTESTED,
        editable=False,
    )
    #: What the AEAT's test environment said when it refused it (empty when its door said nothing but «302»).
    aeat_proof_detail = models.CharField(
        _("AEAT test answer"), max_length=500, blank=True, default="", db_default="", editable=False
    )

    class Meta:
        verbose_name = _("own certificate")
        verbose_name_plural = _("own certificate")
        constraints = [
            models.UniqueConstraint(
                fields=["singleton"], name="verifactu_owncertificate_single_row"
            ),
            models.CheckConstraint(
                condition=Q(singleton=True), name="verifactu_owncertificate_singleton"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.holder} ({self.holder_tax_id})"
