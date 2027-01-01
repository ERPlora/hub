"""Routes of the fields a business adds to its records."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from base import queries, services
from base.schemas.custom_fields import CustomFieldIn, CustomFieldListIn, CustomFieldPatchIn, CustomFieldRefIn

router = Router()


@bind(router, "base.record_field.entities", "/custom-fields/entities")
async def custom_field_entities(request):
    return await run_operation(request, queries.custom_fields.list_entities)


@bind(router, "base.record_field.list", "/custom-fields")
async def custom_field_list(request, params: Query[CustomFieldListIn]):
    return await run_operation(request, queries.custom_fields.list_fields, params)


@bind(router, "base.record_field.detail", "/custom-fields/detail")
async def custom_field_detail(request, params: Query[CustomFieldRefIn]):
    return await run_operation(request, queries.custom_fields.field_detail, params)


@bind(router, "base.record_field.create", "/custom-fields", status=201)
async def custom_field_create(request, data: CustomFieldIn):
    return await run_operation(request, services.custom_fields.create_field, data)


@bind(router, "base.record_field.update", "/custom-fields/update")
async def custom_field_update(request, data: CustomFieldPatchIn):
    return await run_operation(request, services.custom_fields.update_field, data)


@bind(router, "base.record_field.delete", "/custom-fields/delete")
async def custom_field_delete(request, data: CustomFieldRefIn):
    return await run_operation(request, services.custom_fields.delete_field, data)
