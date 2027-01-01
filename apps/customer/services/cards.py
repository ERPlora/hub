"""A customer's card: creating it and updating it (CUSTOMER-F01, F04)."""

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import AI, atomic, operation
from live.outbox import record_event

from apps.customer import events
from apps.customer.models import Customer
from apps.customer.queries.cards import load_detail
from apps.customer.queries.reads import find_customer
from apps.customer.schemas.cards import CustomerCreateIn, CustomerDetailOut, CustomerPatchIn
from apps.customer.services.writes import _changes, _e164
from base.attempts import attempt_of, done_before
from base.custom_field_words import said_values
from base.services.custom_values import hold_fields, set_values

#: The fields a patch may clear by sending ``null``.
NULLABLE = frozenset({"birthday", "anniversary"})
KEY_REUSED = _(
    "The card of %(name)s was already created, as it was before your latest changes. Open it in Customers: saving again "
    "makes another card."
)


def _reused(customer: Customer) -> Conflict:
    return Conflict(str(KEY_REUSED) % {"name": customer.name}, code="customer.attempt_key_reused")


def _made_before(data: CustomerCreateIn) -> Customer | None:
    return done_before(data, lambda key: Customer.objects.filter(attempt_key=key).first(), _reused)


@operation(
    "customer.customer.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="customer.manage",
    input=CustomerCreateIn,
    output=CustomerDetailOut,
    ai=AI(
        "Creates a new customer; only the name is required. The phone is saved in international format "
        "(+34600111222), a number without prefix read in the business's country; one that is not a phone of its "
        "country is refused.",
        asks={
            "en": (
                "add Ana as a customer, her number is 600 111 222",
                "new client: Marta López",
                "save Luis with his email luis@gmail.com",
            ),
            "es": (
                "apúntame a Ana con su teléfono 600 111 222",
                "da de alta a la clienta Marta López",
                "nueva clienta: Lucía, lucia@gmail.com",
                "crea un cliente que se llama Luis",
            ),
        },
    ),
)
def create_customer(ctx: OperationContext, data: CustomerCreateIn) -> dict:
    """Creates a new customer's card; only the name is required. The phone is saved in international format
    (+34600111222), a number without prefix read in the business's country; one that is not a phone of its country
    is refused."""
    already = _made_before(data)
    if already is not None:
        return load_detail(ctx, already)
    values = data.model_dump(exclude={"attempt_key"})
    values["phone"] = _e164(values["phone"], ctx)
    try:
        with atomic():
            customer = Customer.objects.create(**values, **attempt_of(data))
    except IntegrityError:
        # The same attempt was making this card at the same time.
        already = _made_before(data)
        if already is None:
            raise
        return load_detail(ctx, already)
    record_event(ctx, events.CUSTOMER_CREATED, {"id": str(customer.id)})
    return load_detail(ctx, customer)


@operation(
    "customer.customer.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="customer.manage",
    input=CustomerPatchIn,
    output=CustomerDetailOut,
    ai={
        "description": "Updates a customer's card, by its id or its name, phone or email: only the fields sent change, "
        "and with field_values its custom fields too, in one write: required fields must end up filled and values must "
        "match their type, or nothing is saved.",
        "check": "customer.customer.find",
        "asks": {
            "en": ("change Marta's email", "Luis has a new number: 611 222 333", "update Carmen's address"),
            "es": (
                "cámbiale el email a Marta",
                "Luis tiene móvil nuevo: 611 222 333",
                "pon que Carmen vive en Valencia",
            ),
        },
        "summary": said_values,
    },
)
def update_customer(ctx: OperationContext, data: CustomerPatchIn) -> dict:
    """Changes a customer's card, by its id or its name, phone or email. Only the fields sent change. With
    field_values it changes the custom fields too, in the same write: the required ones must end up filled and each
    value must match its type, or nothing is saved."""
    if data.field_values:
        hold_fields(Customer, [item.field_id for item in data.field_values])
    customer = find_customer(ctx, data.id, data.customer, lock=True)
    sent = {
        field: value
        for field, value in data.model_dump(
            exclude_unset=True, exclude={"id", "customer", "field_values"}
        ).items()
        if value is not None or field in NULLABLE
    }
    if "phone" in sent:
        sent["phone"] = _e164(sent["phone"], ctx)
    changes = _changes(customer, sent)
    for field, value in changes.items():
        setattr(customer, field, value)
    if data.field_values is not None and set_values(ctx, customer, data.field_values):
        changes["custom_data"] = customer.custom_data
    if changes:
        customer.save(update_fields=[*changes, "updated_at"])
        record_event(ctx, events.CUSTOMER_UPDATED, {"id": str(customer.id)})
    return load_detail(ctx, customer)
