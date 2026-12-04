"""Fixtures of the reports tests: contexts per role, people who sign what they ask, and the stubbed runner.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
"""

import pytest
from live.context import OperationContext, Scope
from live.meta import all_live_app_configs, permissions_for_role

from apps.sale.tests.conftest import make_user
from base.tenancy.tests.business import HOST, HUB_DB, HUB_DB_COMMITTED, A, B, in_business_a

#: The marks, scopes and fixtures of the businesses' own databases, and the users with a role on a host as Sales makes
#: them, that these tests take from here.
__all__ = ["HOST", "HUB_DB", "HUB_DB_COMMITTED", "A", "B", "in_business_a", "make_user"]


def ctx_for(role: str = "hub_admin", scope: Scope = A, actor="tester", language: str = "en") -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets (permissions from the apps' AppConfig)."""
    return OperationContext(
        scope=scope, actor=actor, permissions=permissions_for_role(all_live_app_configs(), role), language=language
    )


def person_ctx(user, role: str = "hub_admin", scope: Scope = A, language: str = "en") -> OperationContext:
    """The context of a signed-in person: what a report's draft and a block's result belong to."""
    return ctx_for(role, scope, actor=user, language=language)


@pytest.fixture
def ana(make_user):
    return make_user("ana", role="hub_admin")


@pytest.fixture
def marta(make_user):
    return make_user("marta", role="hub_manager")
