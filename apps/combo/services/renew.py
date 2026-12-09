"""Changing the dishes of a menu for the ones read in a photo of today's menu (COMBO-F20), in one write: in each course
the photo names, the choices not marked always on the menu that it does not name go and the products it names come in,
last and in its order; the menu's closed price changes if the photo brings another."""

from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.combo import events
from apps.combo.models import ChoiceOption
from apps.combo.queries import renewal
from apps.combo.queries.rows import load_detail
from apps.combo.schemas.choices import MenuRenewIn
from apps.combo.schemas.fields import MAX_OPTIONS
from apps.combo.schemas.menus import ComboDetailOut
from apps.combo.services.choices import TOO_MANY_OPTIONS, _option_event, _sellable_product
from apps.combo.services.menus import _actor, _combo_event
from apps.combo.services.writes import _next_order


def _apply(ctx: OperationContext, change: renewal.CourseChange) -> None:
    if len(change.stays) + len(change.comes_in) > MAX_OPTIONS:
        raise Conflict(str(TOO_MANY_OPTIONS % {"max": MAX_OPTIONS}), code="combo.too_many_options")
    for option in change.goes_out:
        _option_event(ctx, events.OPTION_DELETED, option)
        option.delete()
    start = _next_order(change.group.options)
    for offset, product in enumerate(change.comes_in):
        sellable = _sellable_product(product.pk, None, "courses")
        option = ChoiceOption.objects.create(group=change.group, product=sellable, sort_order=start + offset)
        _option_event(ctx, events.OPTION_CREATED, option)


@operation(
    "combo.combo.renew",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="combo.manage",
    input=MenuRenewIn,
    output=ComboDetailOut,
    expose_api=True,
    ai={
        "description": "Change the dishes of a menu to match a photo of today's menu (a blackboard, a sheet) the person "
        "attaches, not the menu's own picture: give each course written in the photo with its products. In those courses "
        "the choices always on the menu stay, the others the photo leaves out go and the new products enter. Courses not "
        "in the photo do not change. When a product is refused as not in Inventory and the refusal names one like it, "
        "send this whole change again with that name, the price too; with none like it, ask what it is called there.",
        "risk": "high",
        "check": "combo.combo.renew_check",
        "summary": renewal.summary,
        "asks": {
            "en": (
                "change today's dishes of the menu to those on this blackboard photo",
                "here is a picture of today's board, change the dishes of the menu to match it",
            ),
            "es": (
                "cambia los platos de hoy del menú por los de esta foto de la pizarra",
                "aquí tienes la pizarra de hoy, pon esos platos en el menú del día",
            ),
        },
    },
)
def renew_menu(ctx: OperationContext, data: MenuRenewIn) -> dict:
    combo, changes = renewal.planned(data, lock=True)
    for change in changes:
        _apply(ctx, change)
    if data.price is not None and data.price != combo.price:
        combo.price = data.price
        combo.updated_by = _actor(ctx)
        combo.save(update_fields=["price", "updated_by", "updated_at"])
        _combo_event(ctx, events.COMBO_UPDATED, combo)
    return load_detail(combo.pk, ctx.scope)

