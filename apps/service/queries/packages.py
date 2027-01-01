"""The vouchers of the catalog: a voucher by how a person names it, its rows and its reads."""

from decimal import Decimal
from functools import partial
from uuid import UUID

from django.db.models import Case, CharField, Count, Prefetch, Value, When
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.service.models.packages import Package, PackageItem
from apps.service.queries.reads import _page, _resolve
from apps.service.schemas.fields import PackageRefIn
from apps.service.schemas.packages import PackageListIn, PackageOut, PackagePage
from base import operations as platform
from base.business import money_text, percent_text
from base.ordering import list_order_for
from base.text_search import contains_text

PACKAGE_NOT_FOUND = _("That package does not exist in this business.")
PACKAGE_AMBIGUOUS = _("“%(said)s” matches several packages: %(names)s. Say which one.")

PACKAGE_ORDER = {
    "sort_order": ("sort_order",),
    "name": ("name",),
    "fixed_price": ("fixed_price",),
    "item_count": ("item_count",),
    "status": ("status",),
}


def find_package(  # noqa: PLR0913
    package_id: UUID | None,
    said: str | None,
    *,
    lock: bool = False,
    hold: bool = False,
    include_deleted: bool = False,
    rows=None,
) -> Package:
    """A package by id (a deleted one too with ``include_deleted``), or a live one by its name; from
    ``rows`` when given, in one read (as ``find_service``)."""
    packages = Package.objects.all()
    found_in = packages if rows is None else rows
    return _resolve(
        found_in if include_deleted else found_in.filter(is_deleted=False),
        package_id,
        said,
        lock=lock,
        hold=hold,
        missing=PACKAGE_NOT_FOUND,
        missing_code="service.package_not_found",
        ambiguous=PACKAGE_AMBIGUOUS,
        ambiguous_code="service.package_ambiguous",
        named=packages.filter(is_deleted=False),
    )


def find_package_on_sale(package_id: UUID | None, said: str | None, *, hold: bool = False) -> Package:
    """A live package that is still sold, by id or by name, as a sale of a voucher takes it: one no longer sold is not
    there to sell."""
    package = find_package(package_id, said, hold=hold)
    if not package.is_active:
        raise NotFound(str(PACKAGE_NOT_FOUND), code="service.package_not_found")
    return package


def _packages():
    lines = PackageItem.objects.select_related("service").order_by("sort_order", "id")
    return Package.objects.annotate(
        item_count=Count("items", distinct=True),
        grant_count=Count("grants", distinct=True),
        status=Case(
            When(is_deleted=True, then=Value("deleted")),
            When(is_active=False, then=Value("archived")),
            default=Value("active"),
            output_field=CharField(),
        ),
    ).prefetch_related(Prefetch("items", queryset=lines))


def _discount(package: Package, currency: str) -> str:
    """The discount of a package in words: its amount or its percent; empty for none."""
    if package.discount_type == Package.DiscountType.FIXED:
        return money_text(package.discount_amount, currency) if package.discount_amount else ""
    return percent_text(Decimal(package.discount_percent_bp) / 100) if package.discount_percent_bp else ""


def _package_row(package: Package, currency: str) -> dict:
    fields = (
        "id",
        "name",
        "description",
        "discount_type",
        "discount_percent_bp",
        "discount_amount",
        "fixed_price",
        "validity_days",
        "max_uses",
        "is_active",
        "is_featured",
        "sort_order",
        "status",
        "item_count",
        "grant_count",
        "created_at",
        "updated_at",
    )
    return {
        **{field: getattr(package, field) for field in fields},
        "discount": _discount(package, currency),
        "items": [
            {
                "id": item.id,
                "service_id": item.service_id,
                "service_name": item.service.name,
                "service_price": item.service.price,
                "sessions": item.sessions,
                "sort_order": item.sort_order,
            }
            for item in package.items.all()
        ],
    }


def load_package(ctx: OperationContext, package_id: UUID) -> dict:
    return _package_row(_packages().get(pk=package_id), platform.business_currency(ctx.scope))


@operation(
    "service.package.list",
    kind="query",
    permission="service.view_package",
    input=PackageListIn,
    output=PackagePage,
    expose_api=True,
    ai={
        "description": "List the vouchers of the catalog with their lines, discount, closed price, uses and validity. "
        "status=deleted lists the deleted ones somebody bought.",
        "asks": {
            "en": ("list our vouchers", "show me the session packs on offer"),
            "es": ("enséñame la lista de bonos", "dime qué bonos ofrecemos y cuántas sesiones trae cada uno"),
        },
    },
)
def list_packages(ctx: OperationContext, params: PackageListIn) -> dict:
    """Lists the vouchers of the catalog with their lines, discount, closed price, uses and validity, filtered by name
    or status.

    Without a status it lists the active and the archived ones; status=deleted lists the deleted ones somebody bought."""
    packages = _packages()
    if params.status == "deleted":
        packages = packages.filter(is_deleted=True, grant_count__gt=0)
    else:
        packages = packages.filter(is_deleted=False)
        if params.status is not None:
            packages = packages.filter(is_active=params.status == "active")
    for text in (params.search, params.name):
        if text:
            packages = packages.filter(contains_text(text, "name"))
    return _page(
        packages.order_by(*list_order_for(params.sort, "sort_order", "name", columns=PACKAGE_ORDER, nulls_last=True)),
        params,
        partial(_package_row, currency=platform.business_currency(ctx.scope)),
    )


@operation(
    "service.package.get",
    kind="query",
    permission="service.view_package",
    input=PackageRefIn,
    output=PackageOut,
    expose_api=True,
    ai={
        "description": "Get one voucher of the catalog with its lines, named by its id or its name.",
        "asks": {
            "en": ("what's in the ten-session laser voucher?", "show me the details of the massage pack"),
            "es": ("¿qué incluye el bono de diez sesiones de láser?", "dame los detalles del bono de masajes"),
        },
    },
)
def get_package(ctx: OperationContext, data: PackageRefIn) -> dict:
    """One voucher of the catalog with its lines, discount, closed price, uses and validity, named by its id or its
    name, deleted ones included."""
    return _package_row(
        find_package(data.id, data.package, include_deleted=True, rows=_packages()),
        platform.business_currency(ctx.scope),
    )
