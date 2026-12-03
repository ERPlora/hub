"""Ninja routes of the email inbox: each route calls exactly one operation and holds no logic.

No path parameters: ids travel in the input (query string on GET, body on POST), because a route takes one parameter,
the operation's input.
"""

from live.ninja import bind, run_operation
from ninja import Router

from apps.email_inbox import services
from apps.email_inbox.schemas.attachments import AttachmentFetchIn

router = Router(tags=["email_inbox"])


# Accounts


@bind(router, "email_inbox.account.refresh", "/email_inbox/accounts/refresh")
async def account_refresh(request):
    return await run_operation(request, services.sync.refresh)


# Attachments


@bind(router, "email_inbox.attachment.fetch", "/email_inbox/attachments/fetch")
async def attachment_fetch(request, data: AttachmentFetchIn):
    return await run_operation(request, services.attachments.fetch, data)
