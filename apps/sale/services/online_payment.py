"""The method online payments are charged with: the till does not offer it, so an app that charges online asks for it."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.sale import events
from apps.sale.models.payment_methods import ONLINE_PAYMENT, PaymentMethod
from apps.sale.queries.business import actor
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT
from apps.sale.schemas.fields import EmptyIn
from apps.sale.schemas.settings import OnlineMethodOut
from apps.sale.services.settings import locked_settings


def _online_method() -> PaymentMethod | None:
    return PaymentMethod.objects.filter(name=ONLINE_PAYMENT, is_system=True, available_in_pos=False).first()


@operation(
    "sale.payment_method.ensure_online",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=TAKE_ONLINE_PAYMENT,
    input=EmptyIn,
    output=OnlineMethodOut,
    ai=INTERNAL,
)
def ensure_online_method(ctx: OperationContext, data: EmptyIn) -> dict:
    method = _online_method()
    if method is None:
        # Nothing in the database says there is only one: the settings' row queues two calls at once.
        locked_settings(ctx)
        method = _online_method() or _make_online_method(ctx)
    return {"id": method.id}


def _make_online_method(ctx: OperationContext) -> PaymentMethod:
    method = PaymentMethod.objects.create(
        name=ONLINE_PAYMENT,
        type=PaymentMethod.Type.OTHER,
        is_system=True,
        available_in_pos=False,
        sort_order=100,
        created_by=actor(ctx),
    )
    record_event(ctx, events.PAYMENT_METHOD_CREATED, {"id": str(method.id), "type": method.type})
    return method
