"""Reading the suppliers (``READ ONLY``): their list with how many expenses each has, and one of them."""

from uuid import UUID

from django.db.models import Count, QuerySet
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.expense.models import Supplier
from apps.expense.queries.expenses import VIEW
from apps.expense.schemas import SupplierDetailOut, SupplierListIn, SupplierPage, SupplierRefIn
from base.ordering import list_order
from base.queries.custom_field_lists import narrowed, saying, with_values
from base.queries.custom_fields import shown_on
from base.text_search import contains_text

SUPPLIER_GONE = _("This supplier no longer exists.")


#: What each column of the list sorts by: a name in any case; ties by name.
SUPPLIER_ORDER = {
    "name": (Lower("name"),),
    "tax_id": ("tax_id", Lower("name")),
    "expense_count": ("expense_count", Lower("name")),
}


@operation(
    "expense.supplier.list",
    kind="query",
    permission=VIEW,
    input=SupplierListIn,
    output=SupplierPage,
    expose_api=True,
    ai={
        "description": "Lists the suppliers whose invoices or receipts the business received, by name, with their tax "
        "ID and how many expenses each has; searches the name or the tax ID, a page at a time.",
        "asks": {
            "en": ("which suppliers have sent us invoices?", "what is the tax ID of our electricity supplier?"),
            "es": ("¿qué proveedores tengo dados de alta?", "¿cuál es el NIF de nuestro proveedor de la luz?"),
        },
    },
)
def supplier_list(ctx: OperationContext, params: SupplierListIn) -> dict:
    """The suppliers whose invoices or receipts the business received, a page at a time, by name unless sorted otherwise.
    Each comes with its tax ID and how many expenses it has; searched by a piece of the name or the tax ID."""
    rows = counted()
    if params.search:
        rows = rows.filter(contains_text(params.search, "name", "tax_id") | saying(ctx, Supplier, params.search))
    rows = narrowed(ctx, rows, params.field_filters)
    rows = rows.order_by(*list_order(*SUPPLIER_ORDER[params.sort], descending=params.dir == "desc"))
    return {
        "rows": with_values(ctx, Supplier, list(rows[params.offset : params.offset + params.limit])),
        "total": rows.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "expense.supplier.get",
    kind="query",
    permission=VIEW,
    input=SupplierRefIn,
    output=SupplierDetailOut,
    ai={
        "description": "Returns one supplier by its id: its name, its tax ID, how many expenses it has and its custom fields.",
        "asks": {
            "en": ("how many bills do we have from that supplier?", "show me that supplier's details"),
            "es": ("¿cuántos gastos tenemos de ese proveedor?", "enséñame la ficha de ese proveedor"),
        },
    },
)
def supplier_get(ctx: OperationContext, data: SupplierRefIn) -> Supplier:
    """One supplier, by its id: its name, its tax ID, how many expenses it has and its custom fields."""
    return with_fields(ctx, find_supplier(data.id, rows=counted()))


def with_fields(ctx: OperationContext, supplier: Supplier) -> Supplier:
    """``supplier`` with its ``custom_fields`` (a ``SupplierDetailOut``)."""
    supplier.custom_fields = shown_on(ctx, supplier)
    return supplier


def counted() -> QuerySet[Supplier]:
    return Supplier.objects.annotate(expense_count=Count("expenses"))


def find_supplier(supplier_id: UUID, *, lock: bool = False, rows: QuerySet[Supplier] | None = None) -> Supplier:
    """The supplier ``supplier_id``, its row locked until the end of the command's transaction when ``lock``."""
    found = (Supplier.objects.all() if rows is None else rows).filter(pk=supplier_id)
    supplier = (found.select_for_update(of=("self",)) if lock else found).first()
    if supplier is None:
        raise NotFound(str(SUPPLIER_GONE))
    return supplier
