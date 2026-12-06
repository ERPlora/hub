"""Showing a menu on the menus' public page or taking it off (COMBO-F16): the builder's «Publish online» switch, saved
on the spot. It is the menu's change with that switch alone, so its rules and its event are the same; only its card
differs, one tap like putting it on sale, and its answer says how the menu is left and the page's address, not its
courses."""

from live.context import OperationContext
from live.operations import get, operation

from apps.combo.queries.page import page_url
from apps.combo.schemas.publishing import ComboPublishedOut, ComboPublishIn


@operation(
    "combo.combo.set_published",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="combo.manage",
    input=ComboPublishIn,
    output=ComboPublishedOut,
    expose_api=True,
    ai={
        "description": "Show a menu on the menus' public page or take it off, named by its id or its name: anyone "
        "opens that page from their phone without signing in and sees the published menus the till offers, as they "
        "are now. Nothing else of the menu changes; the answer says whether it shows there and the page's address.",
        "risk": "normal",
        "check": "combo.combo.get",
        "asks": {
            "en": (
                "show the menu of the day to customers on the internet",
                "stop showing the vegan menu online",
            ),
            "es": (
                "pon el menú del día en internet para los clientes",
                "deja de enseñar el menú vegano en internet",
            ),
        },
    },
)
def set_published(ctx: OperationContext, data: ComboPublishIn) -> dict:
    change = get("combo.combo.update")
    changed = change(ctx, change.input.model_validate(data.model_dump(exclude_unset=True)))
    return changed.model_dump() | {"page_url": page_url(ctx)}
