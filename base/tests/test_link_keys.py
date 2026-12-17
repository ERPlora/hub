"""A personal link's key never reaches the Hub's log. A page of the public door at the root of the business's address
takes it in its path (the chat's ``/chat/<key>``), which the server's access log, Django's warnings and a screen's error
report would write: each line shows ``/chat/…`` in its place."""

import json
import logging
import uuid

import pytest

from apps.chat.keys import key_for
from base.link_keys import hidden, root_pages
from base.tenancy.tests.business import HOST, HUB_DB, A
from base.tests.test_public_door import turn_off
from config.tests.test_security_logging import console

#: The fixture this module takes from the log's tests.
__all__ = ["console"]

KEY = key_for(uuid.UUID(int=7), "carmen@example.com")


def test_the_chat_names_its_page_at_the_root_of_the_address_with_its_key_s_pattern():
    assert set(root_pages()) == {"chat"}


@pytest.mark.parametrize(
    ("written", "shown"),
    [
        (f"GET /chat/{KEY}", "GET /chat/…"),
        (f'"GET /chat/{KEY}?emails=off" 200 1234', '"GET /chat/…?emails=off" 200 1234'),
        (f'{{"url":"https://a.erplora.com/chat/{KEY}"}}', '{"url":"https://a.erplora.com/chat/…"}'),
        (f"Not Found: /chat/{KEY}extra", "Not Found: /chat/…extra"),
    ],
)
def test_a_link_s_key_is_hidden_wherever_its_path_is_written(written, shown):
    assert hidden(written) == shown


@pytest.mark.parametrize(
    "written",
    ["GET /chat", "GET /chat/conversations?conversation=1", "/chat/settings", "/p/a/api/chat.public.send", "/chat/short"],
)
def test_every_other_path_is_written_as_it_is(written):
    assert hidden(written) == written


def test_every_key_the_chat_gives_is_hidden():
    for email in ("ana@example.com", "LUIS@Example.com ", "x@y.es"):
        assert hidden(f"/chat/{key_for(uuid.uuid4(), email)}") == "/chat/…"


# The log


@pytest.mark.usefixtures("spa_manifest")
@HUB_DB
def test_django_s_warning_of_a_link_that_is_not_found_writes_no_key(client, console, hub_a):
    turn_off(hub_a, "chat")
    assert client.get(f"/chat/{KEY}", HTTP_HOST=HOST).status_code == 404
    assert "Not Found: /chat/…" in console.getvalue()
    assert KEY not in console.getvalue()


@pytest.mark.usefixtures("hub_a")
@HUB_DB
def test_a_screen_s_error_report_writes_no_key(client, console, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    report = {"kind": "error", "message": "TypeError", "url": f"https://{HOST}/chat/{KEY}?emails=off"}
    answered = client.post("/api/error-report", json.dumps(report), content_type="text/plain", HTTP_HOST=HOST)
    assert answered.status_code == 204
    assert "/chat/…?emails=off" in console.getvalue()
    assert KEY not in console.getvalue()


def test_a_traceback_that_names_a_link_writes_no_key(console):
    try:
        raise ValueError(f"no page at /chat/{KEY}")
    except ValueError:
        logging.getLogger("base").exception("the page failed")
    assert "no page at /chat/…" in console.getvalue()
    assert KEY not in console.getvalue()
