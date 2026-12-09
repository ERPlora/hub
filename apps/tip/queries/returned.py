"""What of a sale's tips goes back to the customer when the sale is refunded whole: its active tips, which Tips voids by
itself then (TIP-F06). Sales asks it through the step of the charge to say it in its refund window (SALE-F31)."""

from django.db.models import Sum
from django.utils import translation
from django.utils.translation import gettext
from live.context import OperationContext
from live.operations import operation

from apps.tip.models import Tip
from apps.tip.schemas import SaleReturnedIn, SaleReturnedOut


@operation(
    "tip.sale.returned",
    kind="query",
    # Only the platform reads it, as Sales does for whoever refunds: no role of the business is given it.
    permission="system.tip",
    input=SaleReturnedIn,
    output=SaleReturnedOut,
    ai={
        "description": "What of a sale's tips goes back to the customer with it when it is refunded whole: its active "
        "tips, which Tips then voids by itself.",
        "risk": "normal",
    },
)
def sale_returned(ctx: OperationContext, data: SaleReturnedIn) -> dict:
    active = Tip.objects.filter(sale_id=data.sale_id, status=Tip.Status.ACTIVE)
    with translation.override(ctx.language):
        return {"amount": active.aggregate(total=Sum("amount"))["total"] or 0, "label": gettext("Tip")}
