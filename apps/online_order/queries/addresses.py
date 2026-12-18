"""The business's public addresses of Online orders, on the host the request came by: the one to order ahead and each
table's page."""

from live.context import OperationContext

from base.qr import public_url


def pickup_url(ctx: OperationContext) -> str:
    """The address to order ahead for pickup: ``/p/<slug>/order`` on the hub's public address."""
    slug = ctx.scope.key
    return f"{public_url(slug, ctx.request)}p/{slug}/order"


def page_url(ctx: OperationContext, code: str) -> str:
    """The address of the table's page that ``code`` opens: ``/p/<slug>/order/<code>``."""
    return f"{pickup_url(ctx)}/{code}"
