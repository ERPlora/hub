"""Ninja routes of the email inbox: each route calls exactly one operation and holds no logic.

No path parameters: ids travel in the input (query string on GET, body on POST), because a route takes one parameter,
the operation's input.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.email_inbox import queries, services
from apps.email_inbox.schemas.accounts import (
    EmailAccountAccessIn,
    EmailAccountConnectIn,
    EmailAccountDiscoverIn,
    EmailAccountListIn,
    EmailAccountRefIn,
    EmailAccountUpdateIn,
    EmailAgentListIn,
)
from apps.email_inbox.schemas.sending import MAX_SEND_BODY, RetryIn, SendIn
from base.request_body import accept_body_up_to

router = Router(tags=["email_inbox"])


# Accounts


@bind(router, "email_inbox.account.list", "/email_inbox/accounts")
async def account_list(request, params: Query[EmailAccountListIn]):
    return await run_operation(request, queries.accounts.list_accounts, params)


@bind(router, "email_inbox.account.discover", "/email_inbox/accounts/discover")
async def account_discover(request, data: EmailAccountDiscoverIn):
    return await run_operation(request, services.accounts.discover, data)


@bind(router, "email_inbox.account.connect", "/email_inbox/accounts/connect")
async def account_connect(request, data: EmailAccountConnectIn):
    return await run_operation(request, services.accounts.connect, data)


@bind(router, "email_inbox.account.update", "/email_inbox/accounts/update")
async def account_update(request, data: EmailAccountUpdateIn):
    return await run_operation(request, services.accounts.update, data)


@bind(router, "email_inbox.account.set_access", "/email_inbox/accounts/access")
async def account_access(request, data: EmailAccountAccessIn):
    return await run_operation(request, services.accounts.set_access, data)


@bind(router, "email_inbox.account.disconnect", "/email_inbox/accounts/disconnect")
async def account_disconnect(request, data: EmailAccountRefIn):
    return await run_operation(request, services.accounts.disconnect, data)


@bind(router, "email_inbox.agent.list", "/email_inbox/agents")
async def agent_list(request, params: Query[EmailAgentListIn]):
    return await run_operation(request, queries.accounts.list_agents, params)


# Sending


@bind(router, "email_inbox.message.send", "/email_inbox/messages/send", status=201)
@decorate_view(accept_body_up_to(MAX_SEND_BODY))
async def message_send(request, data: SendIn):
    return await run_operation(request, services.sending.send_message, data)


@bind(router, "email_inbox.message.retry", "/email_inbox/messages/retry")
async def message_retry(request, data: RetryIn):
    return await run_operation(request, services.sending.retry_message, data)
