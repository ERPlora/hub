"""``base.account_session.session_account``: the erplora.com account behind a session, only when it was opened with it."""

from types import SimpleNamespace

import pytest
from live.context import OperationContext

from base.access import CREDENTIAL_SESSION_KEY
from base.account_session import session_account
from base.tenancy.tests.business import A

HUB = object()


def context_of(username="saas:42", credential="account", hub=HUB, request=True) -> OperationContext:
    session = {} if credential is None else {CREDENTIAL_SESSION_KEY: credential}
    return OperationContext(
        scope=A,
        actor=SimpleNamespace(get_username=lambda: username),
        request=SimpleNamespace(session=session, hub=hub) if request else None,
    )


def test_a_session_opened_with_the_account_is_that_account_s():
    assert session_account(context_of()) == "42"


@pytest.mark.parametrize(
    "context",
    [
        context_of(credential="pin"),
        context_of(credential="badge"),
        context_of(credential=None),
        context_of(username="demo:abc"),
        context_of(username="saas-staff:42"),
        context_of(username="saas-support:42"),
        context_of(hub=None),
        context_of(request=False),
        # A request that went through no session middleware (a test's or a script's own): no session, no account.
        OperationContext(scope=A, actor=SimpleNamespace(get_username=lambda: "saas:42"), request=SimpleNamespace(hub=HUB)),
        OperationContext(scope=A, actor="system"),
        OperationContext(scope=A, actor=None),
    ],
)
def test_any_other_session_has_no_account(context):
    assert session_account(context) is None
