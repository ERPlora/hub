"""«Report a problem» (``base.support.report``): something that fails, told to ERPlora's support and answered by email. A
question or a conversation is the chat's (``base.support.send``).

The user menu's dialog sends it to erplora.com, which mails its support mailbox «Reply-To» the account and limits it
per account (SUPPORT_REPORT_RATELIMIT, the panel's, the hub's and the chat's together): the hub keeps nothing and limits
nothing.
"""

import logging

from django.conf import settings
from django.utils.translation import gettext
from live.context import OperationContext
from live.errors import InvalidPayload, OperationError, PermissionDenied
from live.operations import operation

from base import support_chat
from base.account_session import session_account
from base.permissions import VIEW_HOME
from base.schemas.support_report import SupportReportIn, SupportReportOut

logger = logging.getLogger(__name__)


def _not_sent() -> OperationError:
    return OperationError(
        gettext("We could not send your report. Write to us directly at %(email)s.") % {"email": settings.SUPPORT_EMAIL},
        code="base.report_not_sent",
        status=503,
    )


REPORT = support_chat.Door("/internal/support/report", failed=_not_sent)


@operation(
    "base.support.report",
    kind="command",
    permission=VIEW_HOME,
    input=SupportReportIn,
    output=SupportReportOut,
    # It waits on erplora.com: no transaction holds the hub's connection meanwhile.
    database=False,
)
def support_report(ctx: OperationContext, data: SupportReportIn) -> SupportReportOut:
    """Reports a problem to ERPlora's support with a subject, what happened and the screen the person was on, and says
    where support will answer. The text is never logged. Only for a person who entered with their
    erplora.com account, never with a PIN."""
    if session_account(ctx) is None:
        raise PermissionDenied(
            gettext("Sign in with your erplora.com account to report a problem."), code="base.support_needs_account"
        )
    subject, description = data.subject.strip(), data.description.strip()
    missing = {}
    if not subject:
        missing["subject"] = gettext("Add a subject.")
    if not description:
        missing["description"] = gettext("Describe the problem, please.")
    if missing:
        raise InvalidPayload(" ".join(missing.values()), code="base.support_report_incomplete", fields=missing)
    sent = support_chat.answered(
        ctx,
        REPORT,
        {
            "page": data.page,
            "browser": ctx.request.headers.get("User-Agent", "")[: support_chat.BROWSER_MAX],
            "subject": subject,
            "description": description,
        },
        SupportReportOut,
    )
    logger.info("base.support_report_sent hub=%s", ctx.request.hub.slug)
    return sent
