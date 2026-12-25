"""What the order a customer is about to send comes to (``online_order.public.quote``): its lines priced and valued as
the send prices and values them (``apps.online_order.order_prices``), as the till charges them, and nothing saved. The
page asks it while the business's prices do not carry the VAT: its total is then not the sum of the prices shown, as
the till adds the VAT once on each rate's lines."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.online_order import queries
from apps.online_order.models import Order
from apps.online_order.order_prices import charged, priced_lines
from apps.online_order.queries.ordering_ahead import delivery_zone, refuse_while_both_off
from apps.online_order.schemas.quote import PublicQuoteIn, PublicQuoteOut

PUBLIC = "online_order.public"


# Not an assistant tool and no route: the page's own read, through base's public door, for its visitor.
@operation("online_order.public.quote", kind="query", permission=PUBLIC, input=PublicQuoteIn, output=PublicQuoteOut, ai=INTERNAL)
def public_quote(ctx: OperationContext, data: PublicQuoteIn) -> dict:
    reader = queries.menu_reader(ctx)
    if data.code:
        queries.table_of(reader, data.code)
        channel = Order.Channel.DINE_IN
    else:
        refuse_while_both_off()
        channel = Order.Channel.DELIVERY if data.postal_code else Order.Channel.TAKEAWAY
    lines, amounts = priced_lines(reader, data.lines, channel)
    dishes = charged(reader, lines, amounts)
    zone = delivery_zone(data.postal_code) if data.postal_code else None
    charge = charged(reader, lines, amounts, zone.delivery_fee) if zone and zone.delivery_fee else dishes
    return {"dishes": dishes.total, "lines": charge.lines, "delivery_fee": charge.delivery_fee, "total": charge.total}
