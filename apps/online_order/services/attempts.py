"""An order sent again by the same attempt (ONLINE_ORDER-F04, F09, F14): the answer of the first was lost on its way,
and the retry gets the order the first saved instead of sending the same dishes again."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.online_order.models import Order, Settings
from apps.online_order.schemas import PublicSendIn
from base.attempts import done_before

ORDER_REUSED = _(
    "Your order was already sent, as it was before your latest changes. Sending it again sends another order."
)


def _reused(_order: Order) -> Conflict:
    return Conflict(str(ORDER_REUSED), code="online_order.attempt_key_reused")


def order_before(data: PublicSendIn) -> Order | None:
    """The order this very attempt saved. Asked with its table's code locked, or the orders ahead's turn taken
    (``orders_ahead_turn``), so that the same attempt sent at the same time has finished."""
    return done_before(data, lambda key: Order.objects.filter(attempt_key=key).first(), _reused)


def orders_ahead_turn() -> None:
    """The business's orders ahead wait for each other here, on its settings' row (saved once ordering ahead was turned
    on), until the COMMIT."""
    list(Settings.objects.select_for_update())
