"""The images of the shared library proposed for a menu's photo (COMBO-F14)."""

from live.context import OperationContext
from live.operations import operation

from apps.combo.schemas.images import ComboImageSuggestIn, ComboImageSuggestOut
from base.queries.catalog_images import titled_search

from .reads import find_combo


@operation(
    "combo.combo.suggest_image",
    kind="query",
    permission="combo.view",
    input=ComboImageSuggestIn,
    output=ComboImageSuggestOut,
    expose_api=True,
)
def suggest_image(ctx: OperationContext, data: ComboImageSuggestIn) -> dict:
    """Proposes images of ERPlora's shared image library for a menu's photo, the best matches for its name first, each
    with its title and its reference.

    The menu is named by its id or its name, and the library is searched by that name in either of its languages. It
    sets none: combo.combo.set_image does, with the reference chosen (catalog:<folder>/<name>)."""
    combo = find_combo(data.id, data.combo)
    return {
        "combo_id": combo.id,
        "query": combo.name,
        "rows": titled_search(ctx, combo.name)[: data.limit],
    }
