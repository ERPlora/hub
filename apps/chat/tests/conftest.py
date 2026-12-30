"""Fixtures of the chat tests: contexts per role, the visitor of the public page and helpers that run the operations.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import datetime as dt
import uuid

import pytest
from django.core.cache import cache
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.test import RequestFactory
from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.meta import all_live_app_configs, permissions_for_role
from live.models import OutboxEvent
from live.operations import INTERNAL, get
from pydantic import BaseModel

from apps.chat.keys import hash_key, key_for
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries.attachments import stored
from apps.chat.schemas import NoIn
from apps.sale.tests.conftest import make_user
from base import business_mail
from base.operations import hub_id
from base.schemas.scheduler import PendingOut
from base.sensitive import VIEW_CUSTOMER_CONTACT
from base.tenancy.context import current_alias
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a
from control.models.hubs import Hub

#: The marks, scopes and fixtures of the businesses' own databases that these tests take from here.
__all__ = ["B", "HOST", "HUB_DB", "HUB_DB_COMMITTED", "in_business_a", "make_user"]

#: Where a visitor of the tests comes from, as the door reads it.
VISITOR_ADDRESS = "203.0.113.7"
#: Where the tests of the chat's emails stop the clock.
NOON = dt.datetime(2026, 12, 14, 12, 0, tzinfo=dt.UTC)


def ctx_for(role: str = "hub_admin", scope: Scope = A, actor="tester", language: str = "en") -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets (permissions from the apps' AppConfig)."""
    return OperationContext(
        scope=scope,
        actor=actor,
        permissions=permissions_for_role(all_live_app_configs(), role),
        language=language,
    )


def visitor(scope: Scope = A, language: str = "en", address: str = VISITOR_ADDRESS) -> OperationContext:
    """The context the public door gives whoever opens the chat page: nobody, holding ``chat.public`` only."""
    request = RequestFactory().post(f"/p/{scope.key}/api/chat.public.send", REMOTE_ADDR=address)
    return OperationContext(
        scope=scope, actor=None, permissions=frozenset({"chat.public"}), language=language, request=request
    )


class Browser:
    """A customer's browser on the chat page, writing from ``address`` in ``language``."""

    def __init__(self, scope: Scope = A, language: str = "en", address: str = VISITOR_ADDRESS) -> None:
        self.scope, self.language, self.address = scope, language, address

    def ctx(self) -> OperationContext:
        return visitor(self.scope, self.language, self.address)

    def call(self, name: str, payload: dict | None = None):
        return run(name, payload, self.ctx())

    def send(self, text: str = "¿Tenéis hueco el sábado?", **fields):
        """A message of this browser: the first of a conversation needs ``email``, the next ones its ``key``."""
        return self.call("chat.public.send", {"text": text, "client_key": str(uuid.uuid4()), **fields})


def team(contact: bool = True, actor="tester") -> OperationContext:
    """Somebody of the team who answers the chat, seeing the customers' contact details or not (BASE-F119)."""
    permissions = {"chat.reply", VIEW_CUSTOMER_CONTACT} if contact else {"chat.reply"}
    return OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language="en")


def system(name: str, payload: dict | None = None):
    """Run ``name`` as the platform does its reactions."""
    return run(name, payload, system_context(A))


def conversation(email: str = "carmen@correo.example", **fields) -> Conversation:
    """The conversation of ``email``, started on the chat page."""
    row = Conversation(email=email, language=fields.pop("language", "es"), **fields)
    row.token_hash = hash_key(key_of(row))
    row.save(force_insert=True)
    return row


def key_of(chat: Conversation) -> str:
    """The key of ``chat``, as its emails carry it and its customer's browser keeps it."""
    return key_for(hub_id(A), chat.email)


def written(chat: Conversation, text: str, author: str = Message.Author.CUSTOMER, name: str = "") -> Message:
    return Message.objects.create(conversation=chat, author=author, author_name=name, text=text, client_key=uuid.uuid4())


def photo_in_store(chat: Conversation, key: str = "chat/photo") -> str:
    """A photo the customer sent in ``chat``, kept in the business's file store at ``key``: its path there."""
    photo = Attachment.objects.create(
        message=written(chat, "Este color"), name="color.jpg", content_type="image/jpeg", size=3, file_key=key
    )
    path = stored(system_context(A), photo.file_key)
    storages["hub_files"].save(path, ContentFile(b"JPG"))
    return path


def run(name: str, payload: dict | None = None, ctx: OperationContext | None = None):
    """Run the operation ``name`` with ``payload`` (validated by its input) as ``ctx`` (an admin of A)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(payload or {}))


def blocked(chat: Conversation) -> None:
    """Somebody of the team blocks the email of ``chat``."""
    run("chat.conversation.block", {"conversation_id": str(chat.id)}, team())


def named(name: str, scope: Scope = A) -> None:
    """The business's name, as erplora.com registered it."""
    assert Hub.objects.filter(slug=scope.key).update(name=name) == 1


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")]


def minutes(count: float) -> dt.timedelta:
    return dt.timedelta(minutes=count)


@pytest.fixture
def clock(monkeypatch):
    """The clock stopped at noon; ``clock(at)`` moves it."""

    def move(at: dt.datetime) -> None:
        monkeypatch.setattr(timezone, "now", lambda: at)

    move(NOON)
    return move


def assert_task_operations(next_due: str, commands: list[tuple[str, type[BaseModel], type[BaseModel]]]) -> None:
    """A scheduled task's operations: ``next_due`` says when it is due and each of ``commands`` is a step of its run, with
    its input and its answer; none is the assistant's or the API's, and only the system holds their permission."""
    assert (get(next_due).kind, get(next_due).input, get(next_due).output) == ("query", NoIn, PendingOut)
    for name, op_input, op_output in commands:
        op = get(name)
        assert (op.kind, op.input, op.output) == ("command", op_input, op_output)
    for name in (next_due, *(name for name, _, _ in commands)):
        op = get(name)
        assert (op.permission, op.ai_spec(), op.expose_api) == ("chat.receive", INTERNAL, False)
        assert not ctx_for("hub_owner").has(op.permission)


@pytest.fixture
def after_commit(django_capture_on_commit_callbacks):
    """``after_commit(call)``: runs ``call`` and then what it left for after its COMMIT, as the worker does."""

    def committed(call):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return call()

    return committed


def mail_server(monkeypatch, *codes: str) -> list:
    """The mail server refuses the next letters with ``codes`` (one each), then takes them; what it was handed."""
    handed, send, left = [], business_mail.send_notice, list(codes)

    def server(letter):
        handed.append(letter)
        if left:
            raise business_mail.NotSent(left.pop(0))
        send(letter)

    monkeypatch.setattr(business_mail, "send_notice", server)
    return handed


@pytest.fixture
def store_refuses(hub_files, monkeypatch):
    """The business's file store refuses to keep any file, as when it cannot be reached."""

    def refuse(*args, **kwargs):
        raise OSError("the store is down")

    monkeypatch.setattr(storages["hub_files"], "save", refuse)


def store_cannot_delete(monkeypatch, *paths: str) -> None:
    """The business's file store refuses to delete the files at ``paths``, as when it cannot be reached; it deletes the
    rest."""
    store = storages["hub_files"]
    delete = store.delete

    def refuse(name):
        if name in paths:
            raise OSError("the store is down")
        delete(name)

    monkeypatch.setattr(store, "delete", refuse)


@pytest.fixture(autouse=True)
def fresh_limits():
    """Every test counts its visitors from zero: the limits live in the cache."""
    cache.clear()
    yield
    cache.clear()
