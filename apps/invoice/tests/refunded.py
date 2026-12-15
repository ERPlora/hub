"""A sale given back through Sales' own operation, by the payment it was charged with, and what Invoicing issues for it
when the relay hands it the refund."""

from apps.invoice.tests.conftest import deliver, run
from apps.sale.models.sales import Sale


def refund(sale, amount: int, reason: str = "Broken", lines=()):
    """``amount`` cents of ``sale`` given back, with the ``lines`` that come back; Invoicing's answer to it."""
    payment = Sale.objects.get(pk=sale.id).payments.get()
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": reason,
            "allocations": [{"payment_id": str(payment.id), "amount": amount}],
            "lines": list(lines),
        },
    )
    return deliver("sale.sale.refunded")
