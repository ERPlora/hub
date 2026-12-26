"""Ninja routes of the combo app: each route calls exactly one operation and holds no logic.

No path parameters: ids (or a menu's, a course's or a product's name) travel in the input (query string
on GET, body on POST), because a route takes one parameter, the operation's input. On the query string
of ``resolve`` each pick is a JSON object per ``choices``. The platform's reaction (``drop_product``)
has no route: no person and no API key reaches it.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.combo import queries, services
from apps.combo.schemas.choices import MenuRenewIn, OptionBulkIn, OptionIn, OptionPatchIn, OptionReorderIn
from apps.combo.schemas.courses import GroupIn, GroupPatchIn, GroupReorderIn
from apps.combo.schemas.images import ComboImageIn, ComboImageSuggestIn, ComboImageUploadIn
from apps.combo.schemas.menus import ComboCreateIn, ComboListIn, ComboPatchIn
from apps.combo.schemas.references import ComboRefIn, GroupRefIn, OptionRefIn
from apps.combo.schemas.till import ForSaleIn, ResolveIn
from apps.combo.schemas.on_sale import ComboOnSaleIn
from base.qr import QR_OPENAPI, QrFileIn, served
from base.request_body import accept_body_up_to

router = Router(tags=["combo"])

#: A photo's body: 2 MB of photo in base64 (2 796 204 characters) and the JSON around it.
MAX_PHOTO_BODY = 2_900_000


# Menus


@bind(router, "combo.combo.list", "/combo/combos")
async def combo_list(request, params: Query[ComboListIn]):
    return await run_operation(request, queries.menus.list_combos, params)


@bind(router, "combo.combo.get", "/combo/combos/detail")
async def combo_get(request, params: Query[ComboRefIn]):
    return await run_operation(request, queries.menus.get_combo, params)


@bind(router, "combo.combo.for_sale", "/combo/combos/for_sale")
async def combo_for_sale(request, params: Query[ForSaleIn]):
    return await run_operation(request, queries.till.list_for_sale, params)


@bind(router, "combo.combo.resolve", "/combo/combos/resolve")
async def combo_resolve(request, params: Query[ResolveIn]):
    return await run_operation(request, queries.lines.resolve, params)


@bind(router, "combo.combo.create", "/combo/combos", status=201)
async def combo_create(request, data: ComboCreateIn):
    return await run_operation(request, services.menus.create_combo, data)


@bind(router, "combo.combo.update", "/combo/combos/update")
async def combo_update(request, data: ComboPatchIn):
    return await run_operation(request, services.menus.update_combo, data)


@bind(router, "combo.combo.delete", "/combo/combos/delete")
async def combo_delete(request, data: ComboRefIn):
    return await run_operation(request, services.menus.delete_combo, data)


@bind(router, "combo.combo.set_active", "/combo/combos/set_active")
async def combo_set_active(request, data: ComboOnSaleIn):
    return await run_operation(request, services.on_sale.set_active, data)


@bind(router, "combo.combo.publish", "/combo/combos/publish")
async def combo_publish(request, data: ComboRefIn):
    return await run_operation(request, services.publishing.publish, data)


@bind(router, "combo.combo.unpublish", "/combo/combos/unpublish")
async def combo_unpublish(request, data: ComboRefIn):
    return await run_operation(request, services.publishing.unpublish, data)


@bind(
    router, "combo.combo.renew", "/combo/combos/renew",
    description="Changes the dishes of a menu to those of today's menu, course by course, with the products of each. "
    "In those courses the choices always on the menu stay, the others not given go and the new products enter. Courses "
    "not given do not change. A dish Inventory lacks is created there; when its name is like that of a product on "
    "sale, or the caller may not add products, the whole change is refused with the most alike name.",
)
async def combo_renew(request, data: MenuRenewIn):
    return await run_operation(request, services.renew.renew_menu, data)


@bind(router, "combo.qr.get", "/combo/qr", openapi_extra=QR_OPENAPI)
async def qr_get(request, params: Query[QrFileIn]):
    return served(request, await run_operation(request, queries.qr.get_qr, params))


# Courses


@bind(router, "combo.group.create", "/combo/groups", status=201)
async def group_create(request, data: GroupIn):
    return await run_operation(request, services.courses.create_group, data)


@bind(router, "combo.group.update", "/combo/groups/update")
async def group_update(request, data: GroupPatchIn):
    return await run_operation(request, services.courses.update_group, data)


@bind(router, "combo.group.delete", "/combo/groups/delete")
async def group_delete(request, data: GroupRefIn):
    return await run_operation(request, services.courses.delete_group, data)


@bind(router, "combo.group.reorder", "/combo/groups/reorder")
async def group_reorder(request, data: GroupReorderIn):
    return await run_operation(request, services.courses.reorder_groups, data)


# Choices


@bind(router, "combo.option.create", "/combo/options", status=201)
async def option_create(request, data: OptionIn):
    return await run_operation(request, services.choices.create_option, data)


@bind(router, "combo.option.bulk_create", "/combo/options/bulk_create", status=201)
async def option_bulk_create(request, data: OptionBulkIn):
    return await run_operation(request, services.choices.bulk_create_options, data)


@bind(router, "combo.option.update", "/combo/options/update")
async def option_update(request, data: OptionPatchIn):
    return await run_operation(request, services.choices.update_option, data)


@bind(router, "combo.option.delete", "/combo/options/delete")
async def option_delete(request, data: OptionRefIn):
    return await run_operation(request, services.choices.delete_option, data)


@bind(router, "combo.option.reorder", "/combo/options/reorder")
async def option_reorder(request, data: OptionReorderIn):
    return await run_operation(request, services.choices.reorder_options, data)


# The menu's image (COMBO-F14, base.images)


@bind(router, "combo.combo.set_image", "/combo/combos/image")
async def combo_image_set(request, data: ComboImageIn):
    return await run_operation(request, services.menus.set_image, data)


@bind(
    router, "combo.combo.upload_image", "/combo/combos/image/upload",
    description="Keeps a photo of the menu, a JPG, PNG or WebP of 2 MB at most, as its image.",
)
@decorate_view(accept_body_up_to(MAX_PHOTO_BODY))
async def combo_image_upload(request, data: ComboImageUploadIn):
    return await run_operation(request, services.menus.upload_image, data)


@bind(
    router, "combo.combo.suggest_image", "/combo/combos/image/suggest",
    description="Proposes images of ERPlora's shared image library for a menu's photo, named by its id or its name: "
    "the best matches for its name first, each with its title and its reference (catalog:<folder>/<name>). It sets "
    "none: combo.combo.set_image does, with the reference chosen.",
)
async def combo_image_suggest(request, params: Query[ComboImageSuggestIn]):
    return await run_operation(request, queries.images.suggest_image, params)
