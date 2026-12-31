"""What the tests of the business's own fields share: the cards of Customers, the records that take them."""

from apps.customer.models import Customer
from base.models.custom_fields import CustomField

ENTITY = "customer.customer"


def custom_field(name: str, **more) -> CustomField:
    return CustomField.objects.create(entity=ENTITY, name=name, **more)


def card(name: str = "Ana", kept: dict[CustomField, str] | None = None, **more) -> Customer:
    """A card that keeps ``kept``, each value in its field."""
    values = {str(field.id): value for field, value in (kept or {}).items()}
    return Customer.objects.create(name=name, custom_data=values, **more)


def values(customer: Customer) -> dict[str, str]:
    """What the database holds of ``customer``'s fields, by the field's name."""
    names = {str(field.id): field.name for field in CustomField.objects.all()}
    held = Customer.objects.values_list("custom_data", flat=True).get(pk=customer.pk)
    return {names.get(key, key): value for key, value in held.items()}
