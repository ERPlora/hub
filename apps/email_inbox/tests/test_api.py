"""The email inbox's routes: each bound to its operation, the same map the pages use and the API keeps in parity.

What each route answers is proven beside its operation (``test_api_<part>.py``). Requests go to business A's host
(``HOST``, scope ``A``) with Django's sync test client, which sees the test's transaction.
"""

from live.ninja import ensure_api_parity

from apps.email_inbox.api import router
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

from .conftest import HOST, HUB_DB

ROUTES = {
    ("GET", "/email_inbox/accounts", "email_inbox.account.list"),
    ("POST", "/email_inbox/accounts/discover", "email_inbox.account.discover"),
    ("POST", "/email_inbox/accounts/connect", "email_inbox.account.connect"),
    ("POST", "/email_inbox/accounts/update", "email_inbox.account.update"),
    ("POST", "/email_inbox/accounts/microsoft/sign-in", "email_inbox.account.microsoft_sign_in"),
    ("POST", "/email_inbox/accounts/microsoft/connect", "email_inbox.account.microsoft_connect"),
    ("POST", "/email_inbox/accounts/access", "email_inbox.account.set_access"),
    ("POST", "/email_inbox/accounts/disconnect", "email_inbox.account.disconnect"),
    ("POST", "/email_inbox/accounts/refresh", "email_inbox.account.refresh"),
    ("GET", "/email_inbox/agents", "email_inbox.agent.list"),
    ("GET", "/email_inbox/conversations", "email_inbox.conversation.list"),
    ("GET", "/email_inbox/conversations/detail", "email_inbox.conversation.detail"),
    ("POST", "/email_inbox/conversations/read", "email_inbox.conversation.mark_read"),
    ("POST", "/email_inbox/conversations/assign", "email_inbox.conversation.assign"),
    ("POST", "/email_inbox/conversations/status", "email_inbox.conversation.set_status"),
    ("POST", "/email_inbox/conversations/move", "email_inbox.conversation.move"),
    ("POST", "/email_inbox/conversations/customer", "email_inbox.conversation.link_customer"),
    ("GET", "/email_inbox/messages", "email_inbox.message.list"),
    ("POST", "/email_inbox/messages/send", "email_inbox.message.send"),
    ("POST", "/email_inbox/messages/retry", "email_inbox.message.retry"),
    ("POST", "/email_inbox/messages/move-to-new", "email_inbox.message.move_to_new"),
    ("POST", "/email_inbox/messages/move-back", "email_inbox.message.move_back"),
    ("POST", "/email_inbox/attachments/fetch", "email_inbox.attachment.fetch"),
    ("GET", "/email_inbox/notes", "email_inbox.note.list"),
    ("POST", "/email_inbox/notes", "email_inbox.note.add"),
    ("POST", "/email_inbox/notes/delete", "email_inbox.note.delete"),
    ("GET", "/email_inbox/drafts", "email_inbox.draft.list"),
    ("GET", "/email_inbox/drafts/detail", "email_inbox.draft.get"),
    ("GET", "/email_inbox/drafts/conversation", "email_inbox.draft.for_conversation"),
    ("POST", "/email_inbox/drafts/save", "email_inbox.draft.save"),
    ("POST", "/email_inbox/drafts/discard", "email_inbox.draft.discard"),
    ("POST", "/email_inbox/drafts/take", "email_inbox.draft.take"),
    ("POST", "/email_inbox/drafts/send", "email_inbox.draft.send"),
    ("POST", "/email_inbox/drafts/cancel", "email_inbox.draft.cancel_send"),
    ("POST", "/email_inbox/drafts/send-now", "email_inbox.draft.send_now"),
    ("POST", "/email_inbox/drafts/schedule", "email_inbox.draft.schedule"),
}


def test_every_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB  # the host gate reads the registry's row of the hub (base.middleware)
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "email_inbox.", HOST) == spa_routes("email_inbox.") == ROUTES
