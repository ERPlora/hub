"""The pages of the business's other apps the published page links to: each app asked by its read's name, with a
context that may read only that, only while the app is on in the business, its answer kept a minute, and the link on
the address the page is served on or, on the business's own domain, on its address on erplora.com."""

from types import SimpleNamespace

import pytest
from live.errors import AppInactive, NotFound
from live.operations import registry

from apps.website import app_pages
from apps.website.app_pages import AppPage
from apps.website.tests.conftest import HUB_DB, A, B, later

pytestmark = HUB_DB

READ = "chat.public.page"
#: A page of the Chat app that wants a link while its answer says so.
PAGE = AppPage(app="chat", read=READ, permission="chat.public", path="talk", wanted=lambda answer: answer.wanted)
LINK = f"/p/{A.key}/talk"


class Answering:
    """The app's read: records who asked and answers ``wanted``, or raises ``error``."""

    input = dict

    def __init__(self, wanted: bool = True, error: Exception | None = None) -> None:
        self.wanted, self.error, self.contexts = wanted, error, []

    def __call__(self, ctx, data):
        self.contexts.append(ctx)
        if self.error is not None:
            raise self.error
        return SimpleNamespace(wanted=self.wanted)


def test_the_link_goes_to_the_page_on_the_address_the_page_is_served_on(monkeypatch):
    monkeypatch.setitem(registry, READ, Answering())
    assert app_pages.address(PAGE, A) == LINK


def test_on_the_business_s_own_domain_the_link_goes_to_its_erplora_address(monkeypatch):
    monkeypatch.setitem(registry, READ, Answering())
    assert app_pages.address(PAGE, A, "https://tenant-a.erplora.com/") == "https://tenant-a.erplora.com/p/tenant-a/talk"


def test_a_page_the_door_serves_at_the_root_of_the_address_is_linked_there(monkeypatch):
    # The chat's page is /chat of the business's address, no longer under /p/<slug>/.
    monkeypatch.setitem(registry, READ, Answering())
    root = AppPage(app="chat", read=READ, permission="chat.public", path="chat", wanted=lambda answer: answer.wanted)
    assert app_pages.address(root, A) == "/chat"
    assert app_pages.address(root, A, "https://tenant-a.erplora.com/") == "https://tenant-a.erplora.com/chat"


def test_no_link_while_the_app_s_answer_does_not_want_one(monkeypatch):
    monkeypatch.setitem(registry, READ, Answering(wanted=False))
    assert app_pages.address(PAGE, A) == ""


@pytest.mark.parametrize(
    "error", [AppInactive("Not on in this business."), NotFound("This page does not exist.")], ids=["off", "no page"]
)
def test_no_link_when_the_app_answers_it_is_off_or_has_no_page(monkeypatch, error):
    monkeypatch.setitem(registry, READ, Answering(error=error))
    assert app_pages.address(PAGE, A) == ""


def test_no_link_without_the_app_s_read(monkeypatch):
    monkeypatch.delitem(registry, READ)
    assert app_pages.address(PAGE, A) == ""


def test_no_link_with_the_app_off_in_the_business(monkeypatch):
    read = Answering()
    monkeypatch.setitem(registry, READ, read)
    real = app_pages.active_apps
    monkeypatch.setattr(app_pages, "active_apps", lambda scope: real(scope) - {"chat"})
    assert app_pages.address(PAGE, A) == ""
    assert read.contexts == []


def test_the_app_is_asked_by_nobody_who_may_read_only_its_page(monkeypatch):
    read = Answering()
    monkeypatch.setitem(registry, READ, read)
    app_pages.address(PAGE, A)
    [ctx] = read.contexts
    assert (ctx.scope, ctx.actor, ctx.permissions) == (A, None, frozenset({"chat.public"}))


def test_the_answer_is_kept_a_minute_then_asked_again(monkeypatch):
    read = Answering()
    monkeypatch.setitem(registry, READ, read)
    assert app_pages.address(PAGE, A) == LINK
    read.wanted = False
    later(monkeypatch, 50)
    assert app_pages.address(PAGE, A) == LINK
    later(monkeypatch, 61)
    assert app_pages.address(PAGE, A) == ""
    assert len(read.contexts) == 2


def test_each_page_keeps_its_own_answer(monkeypatch):
    monkeypatch.setitem(registry, READ, Answering())
    other = AppPage(app="chat", read=READ, permission="chat.public", path="other", wanted=lambda answer: not answer.wanted)
    assert (app_pages.address(PAGE, A), app_pages.address(other, A)) == (LINK, "")


def test_each_business_keeps_its_own_answer(monkeypatch):
    read = Answering()
    monkeypatch.setitem(registry, READ, read)
    assert app_pages.address(PAGE, A) == LINK
    read.wanted = False
    assert app_pages.address(PAGE, B) == ""
    assert app_pages.address(PAGE, A) == LINK
