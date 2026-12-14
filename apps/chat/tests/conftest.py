"""Fixtures of the chat tests: contexts per role, the visitor of the public page and helpers that run the operations.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import uuid

import pytest
from django.core.cache import cache
from django.core.files.storage import storages
from django.test import RequestFactory
from live.context import OperationContext, Scope, system_context
from live.meta import all_live_app_configs, permissions_for_role
from live.models import OutboxEvent
from live.operations import get

from apps.chat.keys import COOKIE, hash_key, key_for
from apps.chat.models import Conversation, Message
from base.public_door import KEPT_COOKIES_ATTR
from base.sensitive import VIEW_CUSTOMER_CONTACT
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a
from control.models.hubs import Hub

#: The marks, scopes and fixtures of the businesses' own databases that these tests take from here.
__all__ = ["B", "HOST", "HUB_DB", "HUB_DB_COMMITTED", "in_business_a"]

#: Where a visitor of the tests comes from, as the door reads it.
VISITOR_ADDRESS = "203.0.113.7"


def ctx_for(role: str = "hub_admin", scope: Scope = A, actor="tester", language: str = "en") -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets (permissions from the apps' AppConfig)."""
    return OperationContext(
        scope=scope,
        actor=actor,
        permissions=permissions_for_role(all_live_app_configs(), role),
        language=language,
    )


def visitor(scope: Scope = A, language: str = "en", address: str = VISITOR_ADDRESS, device: str = "") -> OperationContext:
    """The context the public door gives whoever opens the chat page: nobody, holding ``chat.public`` only, with the
    device's cookie when ``device`` is given."""
    request = RequestFactory().post(f"/p/{scope.key}/api/chat.public.send", REMOTE_ADDR=address)
    if device:
        request.COOKIES[COOKIE] = device
    return OperationContext(
        scope=scope, actor=None, permissions=frozenset({"chat.public"}), language=language, request=request
    )


def kept_cookie(ctx: OperationContext) -> tuple[str, int] | None:
    """The device's cookie the answer to ``ctx``'s call leaves, with its age; ``None`` if it leaves none."""
    return getattr(ctx.request, KEPT_COOKIES_ATTR, {}).get(COOKIE)


class Browser:
    """A customer's browser on the chat page: it sends back the device's cookie the answers leave, as a browser does."""

    def __init__(self, scope: Scope = A, language: str = "en", address: str = VISITOR_ADDRESS) -> None:
        self.scope, self.language, self.address = scope, language, address
        self.device = ""

    def ctx(self) -> OperationContext:
        return visitor(self.scope, self.language, self.address, self.device)

    def call(self, name: str, payload: dict | None = None):
        ctx = self.ctx()
        answer = run(name, payload, ctx)
        if kept := kept_cookie(ctx):
            self.device = kept[0]
        return answer

    def send(self, text: str = "¿Tenéis hueco el sábado?", **fields):
        """A message of this browser: the first of a conversation needs ``email``, the next ones ``conversation_id``."""
        return self.call("chat.public.send", {"text": text, "client_key": str(uuid.uuid4()), **fields})


def team(contact: bool = True, actor="tester") -> OperationContext:
    """Somebody of the team who answers the chat, seeing the customers' contact details or not (BASE-F119)."""
    permissions = {"chat.reply", VIEW_CUSTOMER_CONTACT} if contact else {"chat.reply"}
    return OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language="en")


def system(name: str, payload: dict | None = None):
    """Run ``name`` as the platform does its reactions."""
    return run(name, payload, system_context(A))


def conversation(email: str = "carmen@correo.example", **fields) -> Conversation:
    """A conversation started on the chat page with ``email``."""
    row = Conversation(email=email, language=fields.pop("language", "es"), **fields)
    row.token_hash = hash_key(key_for(row.id))
    row.save(force_insert=True)
    return row


def written(chat: Conversation, text: str, author: str = Message.Author.CUSTOMER, name: str = "") -> Message:
    return Message.objects.create(conversation=chat, author=author, author_name=name, text=text, client_key=uuid.uuid4())


def run(name: str, payload: dict | None = None, ctx: OperationContext | None = None):
    """Run the operation ``name`` with ``payload`` (validated by its input) as ``ctx`` (an admin of A)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(payload or {}))


def named(name: str, scope: Scope = A) -> None:
    """The business's name, as erplora.com registered it."""
    assert Hub.objects.filter(slug=scope.key).update(name=name) == 1


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")]


@pytest.fixture
def store_refuses(hub_files, monkeypatch):
    """The business's file store refuses to keep any file, as when it cannot be reached."""

    def refuse(*args, **kwargs):
        raise OSError("the store is down")

    monkeypatch.setattr(storages["hub_files"], "save", refuse)


@pytest.fixture(autouse=True)
def fresh_limits():
    """Every test counts its visitors from zero: the limits live in the cache."""
    cache.clear()
    yield
    cache.clear()
