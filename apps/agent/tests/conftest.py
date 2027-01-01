"""Fixtures of the agent's tests: contexts per role, the business's plan and its apps on or off."""

from live.context import OperationContext, Scope
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get

from base import activation
from base.models.activation import AppActivation
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a
from control.models.hubs import Hub

__all__ = ["HOST", "HUB_DB", "HUB_DB_COMMITTED", "A", "B", "in_business_a"]


def ctx_for(role: str = "hub_owner", scope: Scope = A, *, language: str = "en") -> OperationContext:
    permissions = permissions_for_role(all_live_app_configs(), role)
    return OperationContext(scope=scope, actor="tester", permissions=permissions, language=language)


def run(name: str, data: dict | None = None, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` as its input, validated as a route would."""
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data or {}))


def with_replies(count: int) -> None:
    """The business's plan includes ``count`` replies of the agent a month."""
    Hub.objects.filter(slug=A.key).update(state={"plan": {"slug": "starter", "agent_replies_per_month": count}})


def turn_off(app: str) -> None:
    AppActivation.objects.update_or_create(host=A.key, app=app, defaults={"state": "off", "chosen": False})
    activation.forget(A.key)
