"""What each payment method took and gave back in some sales, for their figures (``sale.sale.stats``)."""

from django.db.models import QuerySet, Sum
from django.utils import translation

from apps.sale.models.payments import SalePayment
from apps.sale.models.refunds import RefundPayment
from apps.sale.queries.payment_methods import method_display_name

#: A method as its tenders keep it: the name and type it had when the money moved.
METHOD = ("method_name", "method_type")


def _moved(tenders: QuerySet) -> dict[tuple[str, str], int]:
    rows = tenders.order_by().values(*METHOD).annotate(moved=Sum("amount"))
    return {(row["method_name"], row["method_type"]): row["moved"] for row in rows}


def by_payment_method(sales: QuerySet, language: str) -> list[dict]:
    """What each payment method charged on ``sales``, what their refunds gave back with it and what it is left with, in
    cents, the one that charged most first, named in ``language``. A refund counts with its sale and with the method the
    money left by, so the rows add up to the revenue of ``sales``."""
    charged = _moved(SalePayment.objects.filter(sale__in=sales))
    given_back = _moved(RefundPayment.objects.filter(refund__sale__in=sales))
    methods = sorted(charged.keys() | given_back.keys(), key=lambda method: (-charged.get(method, 0), method))
    with translation.override(language):
        return [
            {
                "name": method_display_name(name),
                "type": kind,
                "gross_total": charged.get((name, kind), 0),
                "refunded_total": given_back.get((name, kind), 0),
                "total_revenue": charged.get((name, kind), 0) - given_back.get((name, kind), 0),
            }
            for name, kind in methods
        ]
