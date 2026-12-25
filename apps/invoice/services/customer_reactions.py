"""The platform's reactions to Customers. A card merged into another: its quotes and its invoices go on with the card that
stays. A card whose personal data was erased (GDPR): the invoices keep their copy, as the law asks; the log of their
emails, and of their quotes', keeps no address."""

from django.db.models import Q
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.customer.queries.reads import find_customer
from apps.invoice import events
from apps.invoice.models import Invoice, InvoiceEmail
from apps.invoice.models_quote import NAME_MAX_LENGTH, Quote
from apps.invoice.queries.emails import DELIVER
from apps.invoice.schemas.customer_reactions import ReassignedOut
from apps.invoice.schemas.emails import ForgetCustomerIn, ForgottenOut
from apps.invoice.services.quotes import card_name
from base.schemas.customer_events import MergedIn


@operation(
    "invoice.customer.reassign",
    kind="command",
    permission="invoice.reassign_customer",  # Declared by no role: only the system context holds it.
    input=MergedIn,
    output=ReassignedOut,
    ai=INTERNAL,
)
def reassign_customer(ctx: OperationContext, data: MergedIn) -> dict:
    """The quotes and the invoices of a card merged into another point to the card that stays. A quote named as the
    duplicate takes the name of the card that stays; an issued invoice changes nothing it says, only its link."""
    try:
        stays, absorbed = (find_customer(ctx, card, None, live=False) for card in (data.id, data.absorbed_id))
    except NotFound:  # the Hub admin deleted one of them for good
        return {"quotes": 0, "invoices": 0}
    # The quotes are held before the card that stays, as a conversion holds them.
    quotes = list(Quote.objects.select_for_update().filter(customer_id=absorbed.id).order_by("id"))
    for quote in quotes:
        _move(ctx, quote, stays, was=card_name(absorbed))
    moved = Invoice.objects.filter(customer_id=absorbed.id).update(customer_id=stays.id)
    return {"quotes": len(quotes), "invoices": moved}


def _move(ctx: OperationContext, quote: Quote, stays, *, was: str) -> None:
    fields = ["customer_id"]
    quote.customer = stays
    name = card_name(stays)[:NAME_MAX_LENGTH]
    if quote.customer_name == was != name:
        quote.customer_name = name
        fields.append("customer_name")
    quote.save(update_fields=fields)
    record_event(ctx, events.QUOTE_UPDATED, {"quote_id": str(quote.id), "number": quote.number, "fields": fields})


@operation(
    "invoice.email.forget_customer",
    kind="command",
    permission=DELIVER,
    input=ForgetCustomerIn,
    output=ForgottenOut,
    ai={
        "description": "Platform reaction to customer.customer.erased (GDPR): the emails of the card's invoices and "
        "quotes lose the address they went to; the rest of their log stays.",
        "risk": "normal",
    },
)
def forget_customer(ctx: OperationContext, data: ForgetCustomerIn) -> dict:
    theirs = Q(invoice__customer_id=data.id) | Q(quote__customer_id=data.id)
    addressed = InvoiceEmail.objects.filter(theirs).exclude(to_address="")
    return {"forgotten": addressed.update(to_address="")}
