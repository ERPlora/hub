"""Fixtures of the chat tests: contexts per role, the visitor of the public page and helpers that run the operations.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import pytest
from django.core.cache import cache
from django.test import RequestFactory
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs, permissions_for_role
from live.models import OutboxEvent
from live.operations import get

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


def visitor(scope: Scope = A, language: str = "en", address: str = VISITOR_ADDRESS) -> OperationContext:
    """The context the public door gives whoever opens the chat page: nobody, holding ``chat.public`` only."""
    request = RequestFactory().post("/p/a/api/chat.public.send", REMOTE_ADDR=address)
    return OperationContext(
        scope=scope, actor=None, permissions=frozenset({"chat.public"}), language=language, request=request
    )


def run(name: str, payload: dict | None = None, ctx: OperationContext | None = None):
    """Run the operation ``name`` with ``payload`` (validated by its input) as ``ctx`` (an admin of A)."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(payload or {}))


def named(name: str, scope: Scope = A) -> None:
    """The business's name, as erplora.com registered it."""
    assert Hub.objects.filter(slug=scope.key).update(name=name) == 1


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")]


@pytest.fixture(autouse=True)
def fresh_limits():
    """Every test counts its visitors from zero: the limits live in the cache."""
    cache.clear()
    yield
    cache.clear()
