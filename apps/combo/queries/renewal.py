"""What changing a menu's dishes for those of a photo would do (COMBO-F20), read by the assistant's card before it is
shown and by the write itself: for each course the photo names, the products that come in (a dish Inventory does not
have, by its name as written, for the write to create), the choices that go out and the ones that stay. A dish that
cannot be created, a name that fits several products or a course the menu lacks stops it before any card, so the person
never confirms a change that cannot be made."""

from dataclasses import dataclass
from difflib import get_close_matches

from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.assistant import NAMED
from live.context import OperationContext
from live.errors import InvalidPayload, NotFound, OperationError
from live.operations import INTERNAL, operation
from pydantic import ValidationError

from apps.combo.models import ChoiceGroup, ChoiceOption, Combo
from apps.combo.queries.new_choices import field_refusal
from apps.combo.queries.reads import find_combo, find_group
from apps.combo.queries.rows import load_detail
from apps.combo.schemas.choices import MenuRenewIn
from apps.combo.schemas.menus import ComboDetailOut
from apps.inventory.models import Product
from apps.inventory.queries.reads import find_product
from base.text_search import plain_text

DISHES_NOT_FOUND = _(
    "These dishes are not in Inventory: %(names)s. Create them first or say what they are called there."
)
SIMILAR_NAMES = _("Similar names there: %(names)s.")
#: How alike two names are, from 0 to 1, for one to be a misreading of the other («Chuleta de lomo», «Cinta de lomo»).
ALIKE = 0.7
#: Who may create the dishes Inventory does not have, as Inventory's own write asks.
ADD_PRODUCT = "inventory.add_product"
COMES_IN = _("Comes in: %(name)s")
COMES_IN_NEW = _("Comes in: %(name)s (new in Inventory)")
GOES_OUT = _("Goes out: %(name)s")
STAYS = _("Stays: %(name)s")
STAYS_ALWAYS = _("Stays: %(name)s (always on the menu)")


@dataclass
class CourseChange:
    group: ChoiceGroup
    # A name is a dish Inventory does not have, created by the write.
    comes_in: list[Product | str]
    goes_out: list[ChoiceOption]
    stays: list[ChoiceOption]


def _dishes(said: list[str]) -> list[Product | str]:
    """The products ``said`` names and, as written, the names no product has: once each and in order."""
    dishes: list[Product | str] = []
    seen: set = set()
    for name in said:
        try:
            dish = find_product(None, name)
        except NotFound:
            dish = name
        key = plain_text(dish) if isinstance(dish, str) else dish.pk
        if key not in seen:
            seen.add(key)
            dishes.append(dish)
    return dishes


def _like(lacking: list[str]) -> dict[str, list[str]]:
    """For each dish Inventory does not have, the name of the product on sale most like it, if one is close enough to
    be a misreading."""
    on_sale = Product.objects.filter(is_deleted=False, is_active=True).order_by("name", "id")
    names = {plain_text(name): name for name in on_sale.values_list("name", flat=True)}
    return {dish: [names[match] for match in get_close_matches(plain_text(dish), names, n=1, cutoff=ALIKE)]
            for dish in lacking}


def _check_new(ctx: OperationContext, combo: Combo, lacking: list[str]) -> None:
    """Refuse the dishes Inventory does not have that this change cannot create: one like a product there, most likely
    read wrong, is asked about rather than made up; and every one when the person may not add products or the menu has
    no rate of its own to give them. The refusal says the product most like each, so that a name read wrong in the
    photo is put right, or asked about, without searching Inventory."""
    like = _like(lacking)
    creatable = ctx.has(ADD_PRODUCT) and combo.tax_category_id is not None
    refused = [dish for dish in lacking if like[dish] or not creatable]
    if not refused:
        return
    similar = dict.fromkeys(name for dish in refused for name in like[dish])
    message = str(DISHES_NOT_FOUND) % {"names": ", ".join(dict.fromkeys(refused))}
    if similar:
        message = f"{message} {str(SIMILAR_NAMES) % {'names': ', '.join(similar)}}"
    raise InvalidPayload(message, code="combo.dishes_not_found", fields={"courses": message})


def _change(group: ChoiceGroup, dishes: list[Product | str]) -> CourseChange:
    options = list(group.options.order_by("sort_order", "id").select_related("product"))
    named = {dish.pk for dish in dishes if isinstance(dish, Product)}
    offered = {option.product_id for option in options}
    return CourseChange(
        group=group,
        comes_in=[dish for dish in dishes if isinstance(dish, str) or dish.pk not in offered],
        goes_out=[option for option in options if not option.always_on_menu and option.product_id not in named],
        stays=[option for option in options if option.always_on_menu or option.product_id in named],
    )


def planned(ctx: OperationContext, data: MenuRenewIn, *, lock: bool = False) -> tuple[Combo, list[CourseChange]]:
    """The menu ``data`` names and the change of each course it lists; the courses are locked with ``lock``."""
    combo = find_combo(data.combo_id, data.combo, lock=lock)
    # A course the photo lists twice is one change with the dishes of both mentions.
    said: dict[ChoiceGroup, list[str]] = {}
    for course in data.courses:
        try:
            group = find_group(None, combo.pk, None, course.group, lock=lock)
        except NotFound as error:
            raise field_refusal(error, "courses") from None
        said.setdefault(group, []).extend(course.products)
    changes = [_change(group, _dishes(names)) for group, names in said.items()]
    lacking = [dish for change in changes for dish in change.comes_in if isinstance(dish, str)]
    if lacking:
        _check_new(ctx, combo, lacking)
    return combo, changes


@operation(
    "combo.combo.renew_check",
    kind="query",
    permission="combo.manage",
    input=MenuRenewIn,
    output=ComboDetailOut,
    ai=INTERNAL,
)
def check_renew(ctx: OperationContext, data: MenuRenewIn) -> dict:
    """The menu ``combo.combo.renew`` changes, once every course and every dish it names is there."""
    combo, _changes = planned(ctx, data)
    return load_detail(combo.pk, ctx.scope)


def _comes_in(dish: Product | str) -> str:
    return gettext(COMES_IN_NEW) % {"name": dish} if isinstance(dish, str) else gettext(COMES_IN) % {"name": dish.name}


def _said(change: CourseChange) -> list[str]:
    return [
        *(_comes_in(dish) for dish in change.comes_in),
        *(gettext(GOES_OUT) % {"name": option.product.name} for option in change.goes_out),
        *(
            gettext(STAYS_ALWAYS if option.always_on_menu else STAYS) % {"name": option.product.name}
            for option in change.stays
        ),
    ]


def summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card: the menu, then each course of the photo by its name with what comes in, goes out and stays, then the
    new price if the photo brings one. The card is drawn before its check runs: data the check refuses keep the
    model's own fields, and the check's refusal is what the model hears."""
    try:
        _combo, changes = planned(ctx, MenuRenewIn.model_validate(arguments))
    except (OperationError, ValidationError):
        return fields
    courses = [
        {"name": f"courses.{index}", "label": change.group.name, "kind": "list", "value": _said(change), NAMED: True}
        for index, change in enumerate(changes)
    ]
    first = [field for field in fields if field["name"] not in ("courses", "price")]
    return [*first, *courses, *(field for field in fields if field["name"] == "price")]
