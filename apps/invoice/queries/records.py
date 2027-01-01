"""The name of the catalogue's product or service a line of Invoicing names, for the assistant's card. Invoicing requires
neither Inventory nor Services: it asks their own reads by name, as whoever writes reads them."""

from live.context import OperationContext
from live.operations import Hidden, operation

from apps.invoice.schemas.records import RecordRefIn
from base.operations import call
from base.schemas.assistant import RecordNameOut

#: The read of the app each record is of, by the datum that names it.
READS = {"product_id": "inventory.product.get", "service_id": "service.service.get"}


# Not an assistant tool: what names, on the card of a write of Invoicing, the product or the service of a line
# (``schemas.blocks.ProductIn`` and ``ServiceIn``).
@operation(
    "invoice.record.get",
    kind="query",
    permission="invoice.view_invoice",
    input=RecordRefIn,
    output=RecordNameOut,
    ai=Hidden(reason="system"),
)
def get_record(ctx: OperationContext, data: RecordRefIn) -> dict:
    """Name one product of Inventory or service of Services a line points at, by its id: the card of a write of
    Invoicing shows it. Not an assistant tool."""
    field = next(name for name in READS if getattr(data, name) is not None)
    return {"name": call(ctx, READS[field], {"id": str(getattr(data, field))}).name}
