"""The cart or the order a write takes by the words a person said, found as that write finds it (BASE-F97): the
assistant's card names what each one finds, and the write checks it with the same read before its card, so words that
fit several carts, or none, draw no card and the model asks which one. No tool and no route."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.permissions import refusal

from apps.cart_checkout.queries.reads import find_cart, find_order
from apps.cart_checkout.schemas.carts import CartRefIn
from apps.cart_checkout.schemas.orders import OrderRefIn
from apps.cart_checkout.schemas.said import FoundCartOut, FoundOrderOut

#: The writes that take a cart change carts or start an order from one: the read asks either, as they do.
CART_WRITES = ("cart_checkout.manage_cart", "cart_checkout.checkout")


@operation(
    "cart_checkout.cart.find",
    kind="query",
    permission=None,  # either of CART_WRITES, checked below: no more than the writes it checks ask for
    input=CartRefIn,
    output=FoundCartOut,
    ai=INTERNAL,
)
def find_said_cart(ctx: OperationContext, data: CartRefIn) -> dict:
    """The cart a write takes: by its id, its session code or its customer, as the write finds it."""
    if not any(ctx.has(permission) for permission in CART_WRITES):
        raise refusal(CART_WRITES[0])
    cart = find_cart(data.cart_id, data.session_token, data.customer)
    return {"id": cart.pk, "session_token": cart.session_token, "customer": cart.customer_name or cart.customer_email}


@operation(
    "cart_checkout.order.find",
    kind="query",
    permission="cart_checkout.checkout",
    input=OrderRefIn,
    output=FoundOrderOut,
    ai=INTERNAL,
)
def find_said_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    """The order a write takes: by its id or its number, as the write finds it."""
    order = find_order(data.order_id, data.order_number)
    return {"id": order.pk, "order_number": order.order_number}
