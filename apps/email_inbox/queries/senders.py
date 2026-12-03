"""The accounts a person may send from: what the business's mail (``base.business_mail``) offers as «Send from» when an
invoice or a quote is emailed (EMAIL_INBOX-F20). The same rule as every read: the accounts on the caller's access list."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.email_inbox.schemas.senders import SendersIn, SendersOut

from .access import accounts_of


# Not an assistant tool and no route: only the business's mail asks it.
@operation(
    "email_inbox.account.senders",
    kind="query",
    permission="email_inbox.reply",
    input=SendersIn,
    output=SendersOut,
    ai=INTERNAL,
)
def senders(ctx: OperationContext, data: SendersIn) -> dict:
    return {"rows": [{"id": row.id, "address": row.address, "status": row.status} for row in accounts_of(ctx)]}
