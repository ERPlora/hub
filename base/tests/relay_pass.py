"""Fixtures for the tests of an app whose work goes on in the worker: one pass of the outbox relay, as the worker runs it
every tick, with what each COMMIT leaves for after it; and the assistant's door for the work nobody watches, retrying
at once. An app's ``conftest.py`` imports them."""

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.operations import get

from base.permissions import permissions_of_role
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A


def _run(name: str, data, ctx: OperationContext | None):
    op = get(name)
    payload = data if isinstance(data, op.input) else op.input.model_validate(data or {})
    admin = OperationContext(scope=A, actor="tester", permissions=permissions_of_role("hub_admin"), language="en")
    return op(ctx or admin, payload)


@pytest.fixture
def no_pauses(monkeypatch):
    """The assistant's door retries at once."""
    from base.assistant import chat_turn

    monkeypatch.setattr(chat_turn, "PAUSES", (0, 0))


@pytest.fixture
def worker(monkeypatch, django_capture_on_commit_callbacks):
    """One pass of the outbox relay, as the worker runs it every tick (base.relay); ``worker.request`` runs an operation
    as a request does (an administrator of business A unless ``ctx`` says another), with what its COMMIT leaves for
    after it."""
    from django.db.backends.base.base import BaseDatabaseWrapper

    from base import relay

    monkeypatch.setattr(BaseDatabaseWrapper, "close_if_unusable_or_obsolete", lambda self: None)

    def tick():
        with django_capture_on_commit_callbacks(using=current_alias(), execute=True):
            return relay.run(timezone.now())

    def request(name, data, ctx=None):
        with django_capture_on_commit_callbacks(using=current_alias(), execute=True):
            return _run(name, data, ctx)

    tick.request = request
    return tick
