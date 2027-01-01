"""What of Services travels in an export of the business (BASE-F35) besides its categories and services, which the
platform carries: the vouchers of its catalogue, each with its terms and its services by name and category, read with
Services' own list and written with its own create. A voucher is named by its name. The vouchers sold, and the sessions
spent of them, never travel: they already happened."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext

from base.blueprint.calls import Dataset, Loaded, count_of, create_each, given, identity, ids_of, listed, pages
from base.blueprint.calls import remover, text_of
from base.blueprint.custom_fields import Finder
from base.blueprint.datasets import SERVICE_CATEGORY, known_services, service_categories, to_service

TERMS = (
    "name", "description", "discount_type", "discount_percent_bp", "discount_amount", "fixed_price", "validity_days",
    "max_uses", "is_active", "is_featured", "sort_order",
)  # fmt: skip
LINE_FIELDS = ("service", "service_id", "sessions")


def _package_rows(ctx: OperationContext) -> list[dict]:
    categories = service_categories(ctx)
    return [
        {
            **{name: getattr(row, name) for name in TERMS},
            "items": [
                {"service": item.service_name, SERVICE_CATEGORY: categories.get(item.service_id, ""),
                 "sessions": item.sessions}
                for item in row.items
            ],
        }
        for row in pages(ctx, "service.package.list")
    ]


def _package_load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    """Each voucher the business does not have, by its name, each of its services the one of its name and category."""
    services = known_services(ctx)

    def build(row: dict) -> dict:
        lines = [given(to_service(item, services), LINE_FIELDS) for item in listed(row, "items", dict)]
        return given(row, TERMS) | {"items": lines}

    existing = [identity(row.name) for row in pages(ctx, "service.package.list")]
    create_each(ctx, rows, loaded, name="service.package.create", key=lambda row: identity(text_of(row, "name")),
                existing=existing, build=build, label=lambda row: text_of(row, "name"))


def finder_of_values(ctx: OperationContext) -> Finder:
    """The service a row of the custom fields' values is of (``CustomFieldEntity.finder``): its name in its category."""
    known: dict[tuple, list[str]] = {}
    for service_id, told in known_services(ctx):
        known.setdefault(told, []).append(str(service_id))
    return lambda row: known.get(identity(text_of(row, "name"), text_of(row, "category")), [])


DATASETS = [
    Dataset(
        key="service.package",
        label=_("Vouchers"),
        rows=_package_rows,
        ids=ids_of("service.package.list"),
        count=count_of("service.package.list"),
        load=_package_load,
        remove=remover("service.package.delete"),
        models=("Package", "PackageItem"),
    ),
]
