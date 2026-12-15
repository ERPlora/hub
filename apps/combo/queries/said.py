"""What a write of Menus takes by the words a person said, found as that write finds it (BASE-F97): the menu a new course
or the dishes of a photo go in, a course, the course new choices go in or whose choices are put in order, a choice by
its product, and the product of Inventory a choice offers. The assistant's card names what each one finds, and the
write checks it with the same read before its card: words several records fit, or none, draw no card and the model
asks which one. Each asks what every write of Menus asks, to build menus: whoever builds them without seeing them gets
the card too. No tool and no route: each read takes its data by the names its writes give them."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.combo.schemas.references import GroupRefIn, OptionRefIn
from apps.combo.schemas.said import (
    ChoiceFoundOut,
    CourseFoundOut,
    CourseSaidIn,
    FoundOut,
    MenuSaidIn,
    NewProductSaidIn,
    ProductSaidIn,
)

from .new_choices import course_found, product_said
from .reads import find_combo, find_group, find_option

MANAGE = "combo.manage"
NOTHING_SAID = {"id": None, "name": ""}


@operation("combo.combo.find", kind="query", permission=MANAGE, input=MenuSaidIn, output=FoundOut, ai=INTERNAL)
def find_said_menu(ctx: OperationContext, data: MenuSaidIn) -> dict:
    """The menu a new course or the dishes of a photo go in."""
    menu = find_combo(data.combo_id, data.combo)
    return {"id": menu.pk, "name": menu.name}


@operation("combo.group.find", kind="query", permission=MANAGE, input=GroupRefIn, output=CourseFoundOut, ai=INTERNAL)
def find_said_course(ctx: OperationContext, data: GroupRefIn) -> dict:
    """The course a change or a removal takes."""
    return course_found(find_group(data.id, data.combo_id, data.combo, data.group))


@operation(
    "combo.option.course", kind="query", permission=MANAGE, input=CourseSaidIn, output=CourseFoundOut, ai=INTERNAL
)
def find_course_of_choices(ctx: OperationContext, data: CourseSaidIn) -> dict:
    """The course new choices go in, or whose choices are put in order."""
    return course_found(find_group(data.group_id, data.combo_id, data.combo, data.group))


@operation("combo.option.find", kind="query", permission=MANAGE, input=OptionRefIn, output=ChoiceFoundOut, ai=INTERNAL)
def find_said_choice(ctx: OperationContext, data: OptionRefIn) -> dict:
    """The choice a change or a removal takes, by its product inside its menu and its course."""
    option = find_option(
        data.id, combo_id=data.combo_id, combo=data.combo, group_id=data.group_id, group=data.group, product=data.product
    )
    return {
        "id": option.pk,
        "name": option.product.name,
        "group_name": option.group.name,
        "combo_name": option.group.combo.name,
    }


@operation("combo.option.product", kind="query", permission=MANAGE, input=ProductSaidIn, output=FoundOut, ai=INTERNAL)
def find_said_product(ctx: OperationContext, data: ProductSaidIn) -> dict:
    """The product of Inventory a new choice offers."""
    product = product_said(data.product_id, data.product, "product_id" if data.product_id else "product")
    return {"id": product.pk, "name": product.name}


@operation(
    "combo.option.new_product", kind="query", permission=MANAGE, input=NewProductSaidIn, output=FoundOut, ai=INTERNAL
)
def find_new_product(ctx: OperationContext, data: NewProductSaidIn) -> dict:
    """The product of Inventory a choice offers instead of its own; none said, none (the choice keeps its product)."""
    if data.new_product_id is None and data.new_product is None:
        return NOTHING_SAID
    field = "new_product_id" if data.new_product_id else "new_product"
    product = product_said(data.new_product_id, data.new_product, field)
    return {"id": product.pk, "name": product.name}
