"""The erplora.com account behind a session: what the hub does in a person's name on erplora.com (the support chat, a pass
to its panel) is only theirs to ask when they entered with it."""

from live.context import OperationContext

from base.access import CREDENTIAL_SESSION_KEY
from base.models.sessions import SessionOwner
from base.people import SAAS_PREFIX


def session_account(ctx: OperationContext) -> str | None:
    """The erplora.com account behind this session: only a session opened with it on this hub. A PIN or a badge on a
    shared till, a demo's visitor or a call without a session has none, and neither has a session that
    does not say how it was opened (``CREDENTIAL_SESSION_KEY``): never the account by default."""
    request, user = ctx.request, ctx.actor
    username = user.get_username() if hasattr(user, "get_username") else ""
    session = getattr(request, "session", None)
    opened_with = session.get(CREDENTIAL_SESSION_KEY) if session is not None else None
    if (
        not username.startswith(SAAS_PREFIX)
        or opened_with != SessionOwner.Credential.ACCOUNT
        or getattr(request, "hub", None) is None
    ):
        return None
    return username.removeprefix(SAAS_PREFIX)
