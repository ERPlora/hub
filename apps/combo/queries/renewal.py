"""What changing a menu's dishes for those of a photo would do (COMBO-F20), read by the assistant's card before it is
shown and by the write itself: for each course the photo names, the products that come in, the choices that go out and
the ones that stay. A dish the business does not have, a name that fits several products or a course the menu lacks
stops it before any card, so the person never confirms a change that cannot be made."""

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
COMES_IN = _("Comes in: %(name)s")
GOES_OUT = _("Goes out: %(name)s")
STAYS = _("Stays: %(name)s")
STAYS_ALWAYS = _("Stays: %(name)s (always on the menu)")


@dataclass
class CourseChange:
    group: ChoiceGroup
    comes_in: list[Product]
    goes_out: list[ChoiceOption]
    stays: list[ChoiceOption]


def _products(said: list[str]) -> tuple[list[Product], list[str]]:
    """The products ``said`` names, once each and in order, and the names no product has."""
    found: list[Product] = []
    missing: list[str] = []
    for name in said:
        try:
            product = find_product(None, name)
        except NotFound:
            missing.append(name)
            continue
        if product not in found:
            found.append(product)
    return found, missing


def _refusal(missing: list[str]) -> InvalidPayload:
    """The dishes no product has, and the product on sale most like each one, so that a name read wrong in the photo is
    put right, or asked about, without searching Inventory."""
    on_sale = Product.objects.filter(is_deleted=False, is_active=True).order_by("name", "id")
    names = {plain_text(name): name for name in on_sale.values_list("name", flat=True)}
    matches = [get_close_matches(plain_text(dish), names, n=1, cutoff=ALIKE) for dish in missing]
    similar = dict.fromkeys(names[match] for found in matches for match in found)
    message = str(DISHES_NOT_FOUND) % {"names": ", ".join(dict.fromkeys(missing))}
    if similar:
        message = f"{message} {str(SIMILAR_NAMES) % {'names': ', '.join(similar)}}"
    return InvalidPayload(message, code="combo.dishes_not_found", fields={"courses": message})


def _change(group: ChoiceGroup, products: list[Product]) -> CourseChange:
    options = list(group.options.order_by("sort_order", "id").select_related("product"))
    named = {product.pk for product in products}
    offered = {option.product_id for option in options}
    return CourseChange(
        group=group,
        comes_in=[product for product in products if product.pk not in offered],
        goes_out=[option for option in options if not option.always_on_menu and option.product_id not in named],
        stays=[option for option in options if option.always_on_menu or option.product_id in named],
    )


def planned(data: MenuRenewIn, *, lock: bool = False) -> tuple[Combo, list[CourseChange]]:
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
    changes: list[CourseChange] = []
    missing: list[str] = []
    for group, names in said.items():
        products, absent = _products(names)
        missing += absent
        changes.append(_change(group, products))
    if missing:
        raise _refusal(missing)
    return combo, changes


@operation(
    "combo.combo.renew_check",
    kind="query",
    permission="combo.view",
    input=MenuRenewIn,
    output=ComboDetailOut,
    ai=INTERNAL,
)
def check_renew(ctx: OperationContext, data: MenuRenewIn) -> dict:
    """The menu ``combo.combo.renew`` changes, once every course and every dish it names is there."""
    combo, _changes = planned(data)
    return load_detail(combo.pk, ctx.scope)


def _said(change: CourseChange) -> list[str]:
    return [
        *(gettext(COMES_IN) % {"name": product.name} for product in change.comes_in),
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
        _combo, changes = planned(MenuRenewIn.model_validate(arguments))
    except (OperationError, ValidationError):
        return fields
    courses = [
        {"name": f"courses.{index}", "label": change.group.name, "kind": "list", "value": _said(change), NAMED: True}
        for index, change in enumerate(changes)
    ]
    first = [field for field in fields if field["name"] not in ("courses", "price")]
    return [*first, *courses, *(field for field in fields if field["name"] == "price")]
