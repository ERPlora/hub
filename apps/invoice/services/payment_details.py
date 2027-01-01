"""The business's payment details (INVOICE-F27): kept on the issuer's row, saved only in what is sent, and copied onto
each manual invoice that says none of its own."""

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.models import Issuer
from apps.invoice.queries.issuer import issuer_row
from apps.invoice.schemas.issuer import IssuerOut
from apps.invoice.schemas.payment_details import InvoicePaymentIn, PaymentDetailsIn
from apps.invoice.services.writes import actor

FIELDS = ("payment_method", "payment_iban")


@operation(
    "invoice.payment_details.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.manage_issuer",
    input=PaymentDetailsIn,
    output=IssuerOut,
    ai={
        "asks": {
            "en": (
                "our invoices are paid by bank transfer to ES91 2100 0418 4502 0005 1332",
                "change the IBAN on our invoices to ES91 2100 0418 4502 0005 1332",
                "customers pay us by Bizum: set it as the payment method",
            ),
            "es": (
                "pon en las facturas que se pagan por transferencia al ES91 2100 0418 4502 0005 1332",
                "cambia el IBAN de las facturas a ES91 2100 0418 4502 0005 1332",
                "los clientes nos pagan con Bizum: ponlo como forma de pago",
            ),
        },
        "description": "Set the business's payment details, only in what is sent: how a manual invoice is paid, as its "
        "customer reads it, and the IBAN it is paid to. Every manual invoice issued from now on carries them, and "
        "may say its own; the ones issued keep theirs. Nothing of it goes to VeriFactu.",
        "risk": "high",
    },
)
def update_payment_details(ctx: OperationContext, data: PaymentDetailsIn) -> dict:
    """Set the business's payment details, only in what is sent: how a manual invoice is paid, as its customer reads it,
    and the IBAN it is paid to. Every manual invoice issued from now on carries them, the ones issued keep theirs, and
    nothing of it goes to VeriFactu."""
    issuer, _created = Issuer.objects.select_for_update().get_or_create(singleton=True)
    sent = {field: getattr(data, field) for field in FIELDS if getattr(data, field) is not None}
    changed = {field: value for field, value in sent.items() if value != getattr(issuer, field)}
    if changed:
        for field, value in changed.items():
            setattr(issuer, field, value)
        issuer.updated_by = actor(ctx)
        issuer.save()
        record_event(ctx, events.ISSUER_UPDATED, {"source": issuer.source})
    return issuer_row(issuer)


def payment_of(data: InvoicePaymentIn, issuer: Issuer) -> dict:
    """How a manual invoice is paid: what it says, else what the business says."""
    return {field: getattr(issuer, field) if getattr(data, field) is None else getattr(data, field) for field in FIELDS}
