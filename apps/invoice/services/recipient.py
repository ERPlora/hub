"""The recipient of a document: what was sent and, where nothing was said, the customer's card, as complete as a full
invoice needs it."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload

from apps.customer.queries.reads import find_customer
from apps.invoice.models import Invoice
from apps.invoice.schemas.fields import HOME_COUNTRY, NAME_MAX, TAX_ID_MAX, check_tax_id
from apps.invoice.services.writes import logger

RECIPIENT_INCOMPLETE = _("A full invoice needs the customer's name, tax ID and address.")


FIELD_REQUIRED = _("This field is required.")


TOO_LONG = ngettext_lazy(
    "VeriFactu's record holds at most %(max)s character here: shorten it (on the customer's card).",
    "VeriFactu's record holds at most %(max)s characters here: shorten it (on the customer's card).",
    "max",
)


def _recipient_of(invoice: Invoice) -> dict:
    return {
        "customer_id": invoice.customer_id,
        "customer_name": invoice.customer_name,
        "customer_tax_id": invoice.customer_tax_id,
        "customer_address": invoice.customer_address,
        "customer_country": invoice.customer_country,
        "customer_id_type": invoice.customer_id_type,
    }


def _card_address(card) -> str:
    town = " ".join(part for part in (card.postal_code, card.city) if part)
    return ", ".join(part for part in (card.address, town) if part)


def _without_tax_id(recipient: dict, why: str) -> dict:
    """A simplified invoice (F2) needs no recipient: a tax ID that does not check is left out (the name
    stays) instead of leaving the ticket undone, and the log says so."""
    logger.warning("invoice: a ticket goes without its recipient's tax ID (%s)", why)
    return {**recipient, "customer_tax_id": "", "customer_id_type": ""}


def _chosen_card(ctx: OperationContext, data):
    """The customer's card the recipient names (by id or reference), or ``None``; locked before the document's
    ticket and its series' number, as a charge takes them, and as Customers' writes and the Hub admin's «Delete»
    of a card do: a deletion under way is waited for and the card is gone (404, no number spent), and one that
    comes after waits for the document and finds it protecting the card."""
    if getattr(data, "customer_id", None) is None and not getattr(data, "customer", None):
        return None
    return find_customer(ctx, data.customer_id, data.customer, lock=True)


def _filled_in(data, card, fallback_name: str) -> dict:
    """The recipient's data as sent, and the card's where nothing was said (``None``): an empty text was said, as the
    sheet does with a field someone cleared or with Spain, and the card never takes its place."""
    of_card = {
        "customer_name": (card.company_name or card.name) if card else "",
        "customer_tax_id": card.tax_id if card else "",
        "customer_address": _card_address(card) if card else "",
        "customer_country": card.country if card and card.country != HOME_COUNTRY else "",
    }
    of_card["customer_name"] = of_card["customer_name"] or fallback_name
    filled = {
        field: kept if getattr(data, field) is None else getattr(data, field)
        for field, kept in of_card.items()
    }
    return {"customer": card, **filled, "customer_id_type": data.customer_id_type}


def _checked_tax_id(data, recipient: dict) -> tuple[str, tuple[str, str] | None]:
    """The recipient's tax ID as a document keeps it and, if it cannot be declared, ``(field, message)`` of why. The
    one sent was already checked by its schema; the card's is read here as if it were typed (apps.customer.tax_ids)."""
    tax_id = recipient["customer_tax_id"]
    refusal = getattr(data, "tax_id_refusal", None)
    if data.customer_tax_id is None:
        try:
            tax_id = check_tax_id(
                tax_id, country=recipient["customer_country"], id_type=recipient["customer_id_type"]
            )
        except ValueError as error:
            refusal = (error.field, str(error))
    if refusal is None and len(tax_id) > TAX_ID_MAX:
        refusal = ("customer_tax_id", TOO_LONG % {"max": TAX_ID_MAX})
    return tax_id, refusal


def _refuse_incomplete(recipient: dict) -> None:
    missing = [
        field
        for field in ("customer_name", "customer_tax_id", "customer_address")
        if not recipient[field].strip()
    ]
    if missing:
        raise Conflict(
            str(RECIPIENT_INCOMPLETE),
            code="invoice.recipient_incomplete",
            fields={field: str(FIELD_REQUIRED) for field in missing},
        )


def _recipient(ctx: OperationContext, data, *, full: bool, fallback_name: str = "", card=None) -> dict:
    """The recipient: what was sent, and the customer card's (named by id or reference) where nothing was said. A full
    invoice needs name, tax ID and address (409 with the missing fields)."""
    if card is None:
        card = _chosen_card(ctx, data)
    recipient = _filled_in(data, card, fallback_name)
    recipient["customer_tax_id"], refusal = _checked_tax_id(data, recipient)
    if refusal is not None and full:
        field, message = refusal
        raise InvalidPayload(message, fields={field: message})
    if len(recipient["customer_name"]) > NAME_MAX:
        # A card holds 200 characters; VeriFactu's NombreRazon, 120.
        message = TOO_LONG % {"max": NAME_MAX}
        if full:
            raise InvalidPayload(message, fields={"customer_name": message})
        logger.warning("invoice: a ticket goes without its recipient's name (%s)", message)
        recipient["customer_name"] = ""
    if full:
        _refuse_incomplete(recipient)
    if refusal is not None:
        return _without_tax_id(recipient, refusal[1])
    return recipient
