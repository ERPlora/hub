"""The platform's reaction to Customers: a card whose personal data was erased (GDPR). The invoices keep their copy, as the
law asks; the log of their emails, and of their quotes', keeps no address."""

from django.db.models import Q
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import InvoiceEmail
from apps.invoice.schemas.emails import ForgetCustomerIn, ForgottenOut
from apps.invoice.services.emails import DELIVER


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
