"""Ninja routes of the service app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): a record travels in the input (query string on GET, body on
POST), by its id or by its name. The platform's reactions (``release_member``, ``reassign``) have no
route, nor do the sessions of the till (``service.session.*``), which Sales runs inside its own writes.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.service import queries, services
from apps.service.schemas.assignments import AssignIn, AssignmentListIn, AssignmentPatchIn, AssignmentRefIn, EligibleIn
from apps.service.schemas.catalog import ServiceBulkIn, ServiceCreateIn, ServiceForSaleIn, ServiceListIn, ServicePatchIn
from apps.service.schemas.categories import CategoryIn, CategoryListIn, CategoryPatchIn
from apps.service.schemas.fields import ArchivedServiceRefIn, ByIdIn, CategoryRefIn, PackageRefIn, PageIn, RecordRefIn, ServiceRefIn
from apps.service.schemas.grant_checks import RedeemCheckIn
from apps.service.schemas.grants import AdjustIn, GrantIn, GrantListIn, RedeemIn, VoidIn
from apps.service.schemas.movements import MovementListIn
from apps.service.schemas.packages import PackageIn, PackageListIn, PackagePatchIn
from apps.service.schemas.service_images import ServiceImageIn, ServiceImageSuggestIn, ServiceImageUploadIn
from apps.service.schemas.sessions import SessionRefIn
from apps.service.schemas.settings import SettingsIn
from apps.service.schemas.tender import TenderOptionsIn
from apps.service.schemas.grant_sales import GrantSaleIn
from apps.service.services import grant_sales
from base.request_body import accept_body_up_to

router = Router(tags=["service"])

#: A photo's body: 2 MB of photo in base64 (2 796 204 characters) and the JSON around it.
MAX_PHOTO_BODY = 2_900_000


# Services


@bind(router, "service.service.list", "/service/services")
async def service_list(request, params: Query[ServiceListIn]):
    return await run_operation(request, queries.catalog.list_services, params)


@bind(router, "service.service.get", "/service/services/detail")
async def service_get(request, params: Query[ServiceRefIn]):
    return await run_operation(request, queries.catalog.get_service, params)


@bind(router, "service.service.list_for_sale", "/service/services/for_sale")
async def service_for_sale(request, params: Query[ServiceForSaleIn]):
    return await run_operation(request, queries.catalog.list_for_sale, params)


@bind(router, "service.service.create", "/service/services", status=201)
async def service_create(request, data: ServiceCreateIn):
    return await run_operation(request, services.catalog.create_service, data)


@bind(
    router, "service.service.bulk_create", "/service/services/bulk_create", status=201
)
async def service_bulk_create(request, data: ServiceBulkIn):
    return await run_operation(request, services.catalog.bulk_create_services, data)


@bind(router, "service.service.update", "/service/services/update")
async def service_update(request, data: ServicePatchIn):
    return await run_operation(request, services.catalog.update_service, data)


@bind(router, "service.service.archive", "/service/services/archive")
async def service_archive(request, data: ServiceRefIn):
    return await run_operation(request, services.catalog.archive_service, data)


@bind(router, "service.service.restore", "/service/services/restore")
async def service_restore(request, data: ArchivedServiceRefIn):
    return await run_operation(request, services.catalog.restore_service, data)


@bind(router, "service.catalog.status", "/service/catalog/status")
async def catalog_status(request):
    return await run_operation(request, queries.catalog.catalog_status)


# Categories


@bind(router, "service.category.list", "/service/categories")
async def category_list(request, params: Query[CategoryListIn]):
    return await run_operation(request, queries.categories.list_categories, params)


@bind(router, "service.category.get", "/service/categories/detail")
async def category_get(request, params: Query[CategoryRefIn]):
    return await run_operation(request, queries.categories.get_category, params)


@bind(router, "service.category.create", "/service/categories", status=201)
async def category_create(request, data: CategoryIn):
    return await run_operation(request, services.categories.create_category, data)


@bind(router, "service.category.update", "/service/categories/update")
async def category_update(request, data: CategoryPatchIn):
    return await run_operation(request, services.categories.update_category, data)


@bind(router, "service.category.delete", "/service/categories/delete")
async def category_delete(request, data: CategoryRefIn):
    return await run_operation(request, services.categories.delete_category, data)


# Settings


@bind(router, "service.settings.get", "/service/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "service.settings.update", "/service/settings")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings.update_settings, data)


# Who performs each service


@bind(router, "service.assignment.list", "/service/assignments")
async def assignment_list(request, params: Query[AssignmentListIn]):
    return await run_operation(request, queries.assignments.list_assignments, params)


@bind(router, "service.assignment.get", "/service/assignments/detail")
async def assignment_get(request, params: Query[ByIdIn]):
    return await run_operation(request, queries.assignments.get_assignment, params)


@bind(router, "service.assignment.eligible", "/service/assignments/eligible")
async def assignment_eligible(request, params: Query[EligibleIn]):
    return await run_operation(request, queries.assignments.eligible, params)


@bind(router, "service.assignment.assign", "/service/assignments/assign")
async def assignment_assign(request, data: AssignIn):
    return await run_operation(request, services.assignments.assign, data)


@bind(router, "service.assignment.update", "/service/assignments/update")
async def assignment_update(request, data: AssignmentPatchIn):
    return await run_operation(request, services.assignments.update_assignment, data)


@bind(router, "service.assignment.remove", "/service/assignments/remove")
async def assignment_remove(request, data: AssignmentRefIn):
    return await run_operation(request, services.assignments.remove_assignment, data)


# Packages


@bind(router, "service.package.list", "/service/packages")
async def package_list(request, params: Query[PackageListIn]):
    return await run_operation(request, queries.packages.list_packages, params)


@bind(router, "service.package.get", "/service/packages/detail")
async def package_get(request, params: Query[PackageRefIn]):
    return await run_operation(request, queries.packages.get_package, params)


@bind(router, "service.package.create", "/service/packages", status=201)
async def package_create(request, data: PackageIn):
    return await run_operation(request, services.packages.create_package, data)


@bind(router, "service.package.update", "/service/packages/update")
async def package_update(request, data: PackagePatchIn):
    return await run_operation(request, services.packages.update_package, data)


@bind(router, "service.package.delete", "/service/packages/delete")
async def package_delete(request, data: PackageRefIn):
    return await run_operation(request, services.packages.delete_package, data)


# Vouchers sold


@bind(router, "service.grant.list", "/service/grants")
async def grant_list(request, params: Query[GrantListIn]):
    return await run_operation(request, queries.grants.list_grants, params)


@bind(router, "service.grant.list_orphans", "/service/grants/orphans")
async def grant_orphans(request, params: Query[PageIn]):
    return await run_operation(request, queries.grants.list_orphans, params)


@bind(router, "service.grant.get", "/service/grants/detail")
async def grant_get(request, params: Query[ByIdIn]):
    return await run_operation(request, queries.grants.get_grant, params)


@bind(router, "service.session.get", "/service/sessions/detail")
async def session_get(request, params: Query[SessionRefIn]):
    return await run_operation(request, queries.grants.get_session, params)


@bind(router, "service.grant.void_check", "/service/grants/void_check")
async def grant_void_check(request, params: Query[ByIdIn]):
    return await run_operation(request, queries.grant_checks.void_check, params)


@bind(router, "service.grant.adjust_check", "/service/grants/adjust_check")
async def grant_adjust_check(request, params: Query[ByIdIn]):
    return await run_operation(request, queries.grant_checks.adjust_check, params)


@bind(router, "service.grant.redeem_check", "/service/grants/redeem_check")
async def grant_redeem_check(request, params: Query[RedeemCheckIn]):
    return await run_operation(request, queries.grant_checks.redeem_check, params)


@bind(router, "service.grant.tender_options", "/service/grants/tender_options")
async def grant_tender_options(request, params: Query[TenderOptionsIn]):
    return await run_operation(request, queries.tender.tender_options, params)


@bind(
    router, "service.grant.create", "/service/grants", status=201,
    description="Grants (sells) a voucher of the catalog to a customer (by name or phone), with the amount paid and "
    "the sale that charged it (and its line, if the sale charged several): its uses and validity are frozen and its "
    "expiry counts from the purchase. Without the sale that charged it at the till, its sessions count for nobody's "
    "commission.",
)
async def grant_create(request, data: GrantIn):
    return await run_operation(request, services.grants.create_grant, data)


@bind(router, "service.grant.void", "/service/grants/void")
async def grant_void(request, data: VoidIn):
    return await run_operation(request, services.grants.void_grant, data)


@bind(router, "service.grant.adjust", "/service/grants/adjust")
async def grant_adjust(request, data: AdjustIn):
    return await run_operation(request, services.grants.adjust_grant, data)


@bind(
    router, "service.grant.link", "/service/grants/link",
    description="Links a voucher granted without its sale to the sale (and the line, if it charged several) that "
    "charged it: from now on its sessions count for whoever does them, the ones already done stay at 0, and that much "
    "of the line stops counting for the seller, on the day of that sale. The voucher's id comes from "
    "service.grant.list (by its owner's name or phone, or its package).",
)
async def grant_link_sale(request, data: GrantSaleIn):
    return await run_operation(request, grant_sales.link_sale, data)


@bind(router, "service.grant.redeem", "/service/grants/redeem")
async def grant_redeem(request, data: RedeemIn):
    return await run_operation(request, services.grants.redeem, data)


# Movements


@bind(router, "service.movement.list", "/service/movements")
async def movement_list(request, params: Query[MovementListIn]):
    return await run_operation(request, queries.movements.list_movements, params)


# The service's image (SERVICE-F34, F35; base.images)


@bind(router, "service.service.set_image", "/service/services/image")
async def service_image_set(request, data: ServiceImageIn):
    return await run_operation(request, services.service_images.set_image, data)


@bind(
    router, "service.service.upload_image", "/service/services/image/upload",
    description="Keeps a photo of the service, a JPG, PNG or WebP of 2 MB at most, as its image.",
)
@decorate_view(accept_body_up_to(MAX_PHOTO_BODY))
async def service_image_upload(request, data: ServiceImageUploadIn):
    return await run_operation(request, services.service_images.upload_image, data)


@bind(
    router, "service.service.suggest_image", "/service/services/image/suggest",
    description="Proposes images of ERPlora's shared image library for a service's photo, named by its id or its "
    "name: the best matches for its name first, each with its title and its reference (catalog:<folder>/<name>). It "
    "sets none: service.service.set_image does, with the reference chosen.",
)
async def service_image_suggest(request, params: Query[ServiceImageSuggestIn]):
    return await run_operation(request, queries.catalog.suggest_image, params)


@bind(router, "service.record.get", "/service/records/name")
async def record_name(request, params: Query[RecordRefIn]):
    return await run_operation(request, queries.records.get_record, params)
