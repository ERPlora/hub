"""Route of the business's settings and the hub's context, and of its logo."""

from live.ninja import bind, run_operation
from ninja import Router
from ninja.decorators import decorate_view

from base import queries, services
from base.public_images import MAX_UPLOAD_BODY
from base.request_body import accept_body_up_to
from base.schemas.public_images import ImageUploadIn

router = Router()


@bind(router, "base.business.get", "/business")
async def business_get(request):
    return await run_operation(request, queries.hubs.business_get)


# The logo's file comes in base64, more than Django's ceiling for any other view.
@bind(router, "base.business.logo_set", "/business/logo")
@decorate_view(accept_body_up_to(MAX_UPLOAD_BODY))
async def logo_set(request, data: ImageUploadIn):
    return await run_operation(request, services.business_logo.logo_set, data)


@bind(router, "base.business.logo_remove", "/business/logo/remove")
async def logo_remove(request):
    return await run_operation(request, services.business_logo.logo_remove)
