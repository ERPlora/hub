"""Ninja routes of the email inbox: each route calls exactly one operation and holds no logic.

No path parameters: ids travel in the input (query string on GET, body on POST), because a route takes one parameter,
the operation's input.
"""

from live.ninja import bind, run_operation
from ninja import Router
from ninja.decorators import decorate_view

from apps.email_inbox import services
from apps.email_inbox.schemas.sending import MAX_SEND_BODY, RetryIn, SendIn
from base.request_body import accept_body_up_to

router = Router(tags=["email_inbox"])


# Sending


@bind(router, "email_inbox.message.send", "/email_inbox/messages/send", status=201)
@decorate_view(accept_body_up_to(MAX_SEND_BODY))
async def message_send(request, data: SendIn):
    return await run_operation(request, services.sending.send_message, data)


@bind(router, "email_inbox.message.retry", "/email_inbox/messages/retry")
async def message_retry(request, data: RetryIn):
    return await run_operation(request, services.sending.retry_message, data)
