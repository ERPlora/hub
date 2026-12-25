from django.db import models
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel

#: The longest postal code kept, without its spaces: ten characters hold every country's (``12345-6789`` in the US).
POSTAL_CODE_LENGTH = 10
#: Taxes' factory category of delivering food: the delivery charge's.
DELIVERY_TAX = "restaurant.delivery"


class DeliveryZone(UUIDModel):
    """Where the business delivers orders ahead: its postal codes, what the dishes must add up to and what delivery
    costs."""

    name = models.CharField(_("name"), max_length=100)
    # In the currency's minor unit: 0 is no minimum, and free delivery.
    min_order = models.PositiveIntegerField(_("minimum order"), default=0)
    delivery_fee = models.PositiveIntegerField(_("delivery charge"), default=0)

    class Meta:
        verbose_name = _("delivery zone")
        verbose_name_plural = _("delivery zones")
        ordering = ["name", "id"]

    def __str__(self) -> str:
        return self.name


class DeliveryPostalCode(UUIDModel):
    """A postal code of a delivery zone. Unique: a postal code is in one zone at most, also under two saves at once."""

    zone = models.ForeignKey(
        DeliveryZone, on_delete=models.CASCADE, related_name="postal_codes", verbose_name=_("delivery zone")
    )
    # Without spaces and in capitals, as the zone's form keeps it.
    postal_code = models.CharField(_("postal code"), max_length=POSTAL_CODE_LENGTH, unique=True)

    class Meta:
        verbose_name = _("delivery postal code")
        verbose_name_plural = _("delivery postal codes")
        ordering = ["postal_code"]

    def __str__(self) -> str:
        return self.postal_code
