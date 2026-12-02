"""The pass to erplora.com (``base.saas_pass.create``).

«Upgrade plan» and «erplora.com» arrive already signed in. The Hub signs and the SaaS only checks, so nothing asks the
SaaS anything per request. It is signed at the click, never in the shell's HTML: it would expire in a
minute and every script of the page could read it. The pass opens a session, so it is never logged.
"""

import logging
import secrets
from urllib.parse import urlencode

from django.conf import settings
from django.core import signing as django_signing
from django.utils.translation import gettext
from live.context import OperationContext
from live.errors import Conflict, OperationError, PermissionDenied
from live.operations import INTERNAL, operation

from base import auth
from base.account_session import session_account
from base.operations import is_platform_hub
from base.permissions import OPEN_MANAGEMENT, VIEW_HOME
from base.schemas.saas_pass import SaasPassIn, SaasPassOut

logger = logging.getLogger(__name__)

#: erplora.com's door and its salt: a value signed for anything else with the same secret is no pass.
SAAS_PASS_PATH = "/hub-pass/"
SAAS_PASS_SALT = "erplora.hub-pass.v1"


@operation(
    "base.saas_pass.create",
    kind="command",
    permission=VIEW_HOME,
    input=SaasPassIn,
    output=SaasPassOut,
    # A pass in a chat would stay in its history and in the model's context for a minute.
    ai=INTERNAL,
    database=False,
)
def saas_pass_create(ctx: OperationContext, data: SaasPassIn) -> dict:
    """The address of erplora.com with a pass of this person to this business's plan or panel: a minute, one use. The
    SaaS decides again whether the account is a member; ``business`` here only for who may see that button, ``plan``
    never on ERPlora's own hub, which has none."""
    account = session_account(ctx)
    if account is None:
        raise PermissionDenied(
            gettext("Sign in with your erplora.com account to go there directly."), code="base.saas_pass_needs_account"
        )
    if data.next == "business" and not ctx.has(OPEN_MANAGEMENT):
        raise PermissionDenied(
            gettext("You don't have permission to manage this business on erplora.com."),
            code="base.saas_pass_needs_management",
        )
    if data.next == "plan" and is_platform_hub(ctx.scope):
        raise Conflict(gettext("This business has no plan."), code="base.saas_pass_no_plan")
    secret = settings.INTERNAL_SHARED_SECRET
    if not secret:
        # Django's signer would fall back on SECRET_KEY, and erplora.com would refuse that pass.
        logger.error("base.saas_pass_unavailable hub=%s: INTERNAL_SHARED_SECRET is empty.", ctx.request.hub.slug)
        raise OperationError(
            gettext("We could not open erplora.com directly."), code="base.saas_pass_unavailable", status=503
        )
    token = django_signing.dumps(
        {"user": account, "hub": ctx.request.hub.slug, "next": data.next, "nonce": secrets.token_urlsafe(32)},
        key=secret,
        salt=SAAS_PASS_SALT,
    )
    return {"url": auth.saas_url(f"{SAAS_PASS_PATH}?{urlencode({'pass': token})}")}
