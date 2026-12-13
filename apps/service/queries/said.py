"""What a write of Services takes by the words a person said, found as that write finds it (BASE-F97): the service a
professional is assigned to, a session is spent on or a new voucher covers, the archived service brought back, the
category a service or several new ones go in, the category another goes inside, the professional who performs a service or did a session
and the voucher sold and its owner. The assistant's card names what each one finds, and the write checks them with the same read
before its card: words several records fit, or none, draw no card and the model asks which one. No tool and no route:
each read takes its data by the names its writes give them."""

from uuid import UUID

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.queries.said import said_customer
from apps.service.queries.catalog import find_service
from apps.service.queries.categories import find_category
from apps.service.queries.packages import find_package_on_sale
from apps.service.schemas.fields import ArchivedServiceRefIn
from apps.service.schemas.said import (
    CategorySaidIn,
    CustomerSaidIn,
    FoundAllOut,
    FoundOut,
    MemberSaidIn,
    PackageSaidIn,
    PackageServicesIn,
    ParentSaidIn,
    ServiceSaidIn,
    ServicesCategoriesIn,
)
from apps.staff.queries.reads import resolve_member

NOTHING_SAID = {"id": None, "name": ""}


def _category(category_id: UUID | None, said: str | None) -> dict:
    if category_id is None and not said:
        return NOTHING_SAID
    category = find_category(category_id, said)
    return {"id": category.pk, "name": category.name}


@operation(
    "service.service.find",
    kind="query",
    permission="service.view_service",
    input=ServiceSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_service(ctx: OperationContext, data: ServiceSaidIn) -> dict:
    """The service a professional is assigned to, a session is spent on or a line of a new voucher covers; none said,
    none (a session spent on no service in particular)."""
    if data.service_id is None and not data.service:
        return NOTHING_SAID
    service = find_service(data.service_id, data.service)
    return {"id": service.pk, "name": service.name}


@operation(
    "service.service.archived",
    kind="query",
    permission="service.change_service",
    input=ArchivedServiceRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_archived_service(ctx: OperationContext, data: ArchivedServiceRefIn) -> dict:
    """The archived service brought back: by its name, among the archived ones."""
    service = find_service(data.id, data.service, archived=True)
    return {"id": service.pk, "name": service.name}


@operation(
    "service.category.find",
    kind="query",
    permission="service.view_category",
    input=CategorySaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_category(ctx: OperationContext, data: CategorySaidIn) -> dict:
    """The category a service goes in; none said, none (a new one goes in none, a changed one keeps its own)."""
    return _category(data.category_id, data.category)


@operation(
    "service.service.categories",
    kind="query",
    permission="service.change_service",
    input=ServicesCategoriesIn,
    output=FoundAllOut,
    ai=INTERNAL,
)
def find_new_services_categories(ctx: OperationContext, data: ServicesCategoriesIn) -> dict:
    """The category each of several new services goes in, line by line; none for a line that says none."""
    found = [_category(line.category_id, line.category) for line in data.services]
    return {"ids": [category["id"] for category in found], "names": [category["name"] for category in found]}


@operation(
    "service.category.parent",
    kind="query",
    permission="service.view_category",
    input=ParentSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_parent(ctx: OperationContext, data: ParentSaidIn) -> dict:
    """The category another goes inside; none said, none (a new one is a root category, a moved one stays)."""
    return _category(data.parent_id, data.parent)


@operation(
    "service.member.find",
    kind="query",
    permission="service.view_service",
    input=MemberSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_member(ctx: OperationContext, data: MemberSaidIn) -> dict:
    """The professional of Staff who performs a service or did a session; none said, none (a session that counts for
    nobody)."""
    if data.member_id is None and not data.member:
        return NOTHING_SAID
    member = resolve_member(data.member_id, data.member)
    return {"id": member.pk, "name": member.full_name}


@operation(
    "service.grant.package",
    kind="query",
    permission="service.grant_package",
    input=PackageSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_package_sold(ctx: OperationContext, data: PackageSaidIn) -> dict:
    """The voucher of the catalog a sale grants, among the ones still on sale."""
    package = find_package_on_sale(data.package_id, data.package)
    return {"id": package.pk, "name": package.name}


@operation(
    "service.grant.customer",
    kind="query",
    permission="service.grant_package",
    input=CustomerSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_voucher_owner(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer a voucher is sold to, as selling it finds them: by their name, phone or email."""
    return said_customer(ctx, data.customer_id, data.customer)


@operation(
    "service.package.services",
    kind="query",
    permission="service.add_package",
    input=PackageServicesIn,
    output=FoundAllOut,
    ai=INTERNAL,
)
def find_package_services(ctx: OperationContext, data: PackageServicesIn) -> dict:
    """The services a new voucher covers, line by line, as creating it finds them."""
    services = [find_service(line.service_id, line.service) for line in data.items]
    return {"ids": [service.pk for service in services], "names": [service.name for service in services]}
