"""What a new tip takes by the words a person said, found as its write finds it (BASE-F97): the sale it is recorded on
and the payment method it was paid with. The assistant's card names what each one finds, and the write checks them with
the same read before its card: words no record fits, or several payment methods do, draw no card and the model asks
which one. No tool and no route: each read takes its data by the names the write gives them."""

from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import INTERNAL, operation

from apps.sale.models.sales import Sale
from apps.sale.queries.payment_methods import find_method
from apps.sale.queries.sales import find_sale
from apps.tip.schemas.said import FoundOut, MethodSaidIn, SaleSaidIn

SALE_NOT_FOUND = _("That sale does not exist.")
SALE_VOIDED = _("That sale is voided: it takes no tip.")

NOTHING_SAID = {"id": None, "name": ""}
# A tip takes the sale and the payment method a person says with no permission of Sales: only whoever may record one
# hears what the words find.
RECORD_A_TIP = "tip.add_tip"


def tipped_sale(sale_id: UUID | None, number: str | None) -> Sale:
    """The sale a tip goes on, by its id or its number, among every sale of the business: one charged and neither voided
    nor refunded whole."""
    try:
        sale = find_sale(sale_id, number)
    except NotFound:
        raise Conflict(str(SALE_NOT_FOUND), code="tip.sale_not_found") from None
    if sale.status != Sale.Status.COMPLETED:
        raise Conflict(str(SALE_VOIDED), code="tip.sale_voided")
    return sale


@operation(
    "tip.tip.sale",
    kind="query",
    permission=RECORD_A_TIP,
    input=SaleSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_sale(ctx: OperationContext, data: SaleSaidIn) -> dict:
    """The sale a tip is recorded on; none said, none (the tip goes to the pool)."""
    if data.sale_id is None and data.sale is None:
        return NOTHING_SAID
    sale = tipped_sale(data.sale_id, data.sale)
    return {"id": sale.pk, "name": sale.number}


@operation(
    "tip.tip.method",
    kind="query",
    permission=RECORD_A_TIP,
    input=MethodSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_method(ctx: OperationContext, data: MethodSaidIn) -> dict:
    """The payment method a tip was paid with; none said, none (a tip to the pool is in cash)."""
    if data.method_id is None and data.method is None:
        return NOTHING_SAID
    method = find_method(data.method_id, data.method)
    return {"id": method.pk, "name": method.display_name}
