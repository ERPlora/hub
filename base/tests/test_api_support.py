"""The routes of ERPlora's support (``base.api.support``): the chat's and the report of a problem, each one its operation,
and the one body of the API that carries the files of a message."""

import httpx
import respx

from base import support_chat
from base.api import support
from base.schemas.support_chat import MAX_TEXT
from base.tenancy.tests.business import HOST, HUB_DB, in_business_a
from base.tests.account_sessions import account, ana
from base.tests.routes import bound_routes
from base.tests.test_support_chat import MESSAGE, SAAS, SEND, photo, send

__all__ = ["account", "ana", "in_business_a"]

pytestmark = HUB_DB

SUPPORT_CHAT_ROUTES = {
    ("POST", "/support/messages/send", "base.support.send"),
    ("GET", "/support/messages", "base.support.messages"),
    ("POST", "/support/messages/read", "base.support.read"),
    ("GET", "/support/unread", "base.support.unread"),
    # A file's own address, for the page to show it or link to it.
    ("GET", "/support/attachments", "base.support.attachment"),
    ("POST", "/support/report", "base.support.report"),
}


def test_the_routes_are_the_operations_of_support():
    assert bound_routes(support.router) == SUPPORT_CHAT_ROUTES


@respx.mock
def test_a_message_weighs_more_than_any_other_body_of_the_api(client, account, settings):
    settings.DATA_UPLOAD_MAX_MEMORY_SIZE = 1024
    respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json=MESSAGE))

    assert send(client, attachments=[photo(b"x" * 4096)]).status_code == 200


def test_the_heaviest_message_allowed_fits_in_its_body():
    # In base64 a file grows a third, and in JSON a character of the text may take six (``\\u00e1``).
    assert support.MAX_SEND_BODY > 4 * support_chat.MAX_FILES_BYTES / 3 + 6 * MAX_TEXT


def test_a_body_past_the_limit_is_refused_before_it_is_read(client, account):
    response = client.post(
        "/api/support/messages/send",
        "{}",
        content_type="application/json",
        HTTP_HOST=HOST,
        CONTENT_LENGTH=str(support.MAX_SEND_BODY + 1),
    )

    assert response.status_code == 413


def test_a_file_s_address_that_names_no_file_is_a_422(client, account):
    assert client.get("/api/support/attachments", {"id": "nothing"}, HTTP_HOST=HOST).status_code == 422
