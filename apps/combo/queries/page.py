"""The address of the menus' public page (COMBO-F16, F17): ``/p/<slug>/menu`` on the hub's public address, the same
for every menu of the business."""

from live.context import OperationContext

from base.qr import public_url

#: The page under ``/p/<slug>/``, as ``apps.py`` gives it to base's public door.
PAGE = "menu"


def page_url(ctx: OperationContext) -> str:
    """The page's address, on the host the request came by (``https://<slug>.<domain>/`` without one)."""
    slug = ctx.scope.key
    return f"{public_url(slug, ctx.request)}p/{slug}/{PAGE}"
