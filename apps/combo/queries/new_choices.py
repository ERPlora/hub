"""What new choices name, read before the assistant's card of the write that adds them (COMBO-F06): the course, and each
product as the write finds it in Inventory. A product the business does not have is refused at once, on its field, and
the person never sees a card for it: the model hears which one is missing, and looks it up or asks."""

from uuid import UUID

from live.context import OperationContext
from live.errors import InvalidPayload, NotFound
from live.operations import INTERNAL, operation

from apps.combo.models import ChoiceGroup
from apps.combo.schemas.choices import OptionBulkIn
from apps.combo.schemas.said import CourseFoundOut
from apps.inventory.models import Product
from apps.inventory.queries.reads import find_product

from .reads import find_group


def field_refusal(error: NotFound, field: str) -> InvalidPayload:
    """A reference of a write that does not exist is a 422 on its field, not a 404 of the write."""
    return InvalidPayload(error.message, code="invalid_field", fields={field: error.message})


def product_said(product_id: UUID | None, said: str | None, field: str) -> Product:
    """The live product a new choice names, by its id or as the person says it; one that is not there is a 422 on
    ``field``, never a 404 of the write."""
    try:
        return find_product(product_id, said)
    except NotFound as error:
        raise field_refusal(error, field) from None


def course_found(group: ChoiceGroup) -> dict:
    """A course as a read of what a write takes answers it: by its name, with the name of its menu."""
    return {"id": group.pk, "name": group.name, "combo_name": group.combo.name}


@operation(
    "combo.option.bulk_check",
    kind="query",
    permission="combo.manage",
    input=OptionBulkIn,
    output=CourseFoundOut,
    ai=INTERNAL,
)
def check_options(ctx: OperationContext, data: OptionBulkIn) -> dict:
    """The course ``combo.option.bulk_create`` adds its choices to, once every product it offers is there."""
    course = find_group(data.group_id, data.combo_id, data.combo, data.group)
    for product_id in data.product_ids:
        product_said(product_id, None, "product_ids")
    return course_found(course)
