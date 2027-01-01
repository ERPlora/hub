"""Showing a menu on the menus' public page or taking it off (COMBO-F16): the builder's «Publish online» switch, saved
on the spot, and, as the website publishes and unpublishes, two writes. Each is the menu's change with that switch
alone, so its rules and its event are the same; only its card differs, one tap like putting it on sale, and its answer
says how the menu is left and the page's address, not its courses."""

from live.context import OperationContext
from live.operations import get, operation

from apps.combo.queries.page import page_url
from apps.combo.schemas.publishing import ComboPublishedOut
from apps.combo.schemas.references import ComboRefIn


def _published(ctx: OperationContext, data: ComboRefIn, on: bool) -> dict:
    change = get("combo.combo.update")
    changed = change(ctx, change.input.model_validate({**data.model_dump(exclude_unset=True), "is_published": on}))
    return changed.model_dump() | {"page_url": page_url(ctx)}


@operation(
    "combo.combo.publish",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="combo.manage",
    input=ComboRefIn,
    output=ComboPublishedOut,
    expose_api=True,
    ai={
        "description": "Show a menu on the business's public page of menus, named by its id or its name: anyone opens "
        "that page from their phone without signing in and sees the published menus the till offers, as they are now. "
        "Nothing else of the menu changes; the answer says whether it shows there and the page's address. To take it "
        "off, combo.combo.unpublish.",
        "risk": "normal",
        "check": "combo.combo.get",
        "asks": {
            "en": (
                "show the menu of the day to customers on the internet",
                "publish the vegan menu on the web for everyone to see",
            ),
            "es": (
                "publica en internet el menú infantil para que lo vean los clientes",
                "que los clientes vean el menú vegano en internet",
            ),
        },
    },
)
def publish(ctx: OperationContext, data: ComboRefIn) -> dict:
    """Shows a menu on the business's public page of menus, named by its id or its name; nothing else of the menu
    changes.

    Anyone opens that page without signing in and sees the published menus the till offers, as they are now. The answer
    says whether the menu shows there and the page's address. To take it off, combo.combo.unpublish."""
    return _published(ctx, data, True)


@operation(
    "combo.combo.unpublish",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="combo.manage",
    input=ComboRefIn,
    output=ComboPublishedOut,
    expose_api=True,
    ai={
        "description": "Take a menu off the business's public page of menus, named by its id or its name: it stays on "
        "the list of menus and on sale, and the page no longer shows it (with no menu published, the page does not "
        "exist). Nothing else of the menu changes. To show it again, combo.combo.publish.",
        "risk": "normal",
        "check": "combo.combo.get",
        "asks": {
            "en": (
                "stop showing the vegan menu online",
                "customers shouldn't see the kids' menu on the internet any more",
            ),
            "es": (
                "deja de enseñar el menú vegano en internet",
                "que los clientes ya no vean el menú infantil en internet",
            ),
        },
    },
)
def unpublish(ctx: OperationContext, data: ComboRefIn) -> dict:
    """Takes a menu off the business's public page of menus, named by its id or its name; it stays on the list of menus
    and on sale.

    With no menu published, the page does not exist. The answer says how the menu is left and the page's address. To
    show it again, combo.combo.publish."""
    return _published(ctx, data, False)
