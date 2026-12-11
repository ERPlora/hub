"""Whether the caller may run any of several writes of Staff."""

from live.context import OperationContext
from live.permissions import refusal


def require_any(ctx: OperationContext, permissions: tuple[str, ...]) -> None:
    """Refuse whoever has none of ``permissions``: a read that checks several writes before their card asks for no more
    than any of them asks for."""
    if not any(ctx.has(permission) for permission in permissions):
        raise refusal(permissions[0])
