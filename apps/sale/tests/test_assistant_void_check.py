"""Deleting a table's open check, as the till's «Delete check» button does: whoever may not void a check with something
on it is sent by the void (``sale.order.void``) to the manager's door (``sale.order.void_ordered``).
"""

import inspect

import pytest
from live.operations import get

from apps.sale.tests.conftest import HUB_DB, ctx_for
from base import assistant

VOID = "sale.order.void"
VOID_ORDERED = "sale.order.void_ordered"


def test_the_void_names_the_managers_door():
    assert VOID_ORDERED in inspect.getdoc(get(VOID).fn)


@HUB_DB
@pytest.mark.parametrize(
    ("language", "task"),
    [("en", "void a check with something ordered on it"), ("es", "anular una cuenta con algo pedido")],
)
def test_an_employee_searching_for_the_managers_door_finds_it(language, task):
    tools = assistant.tools.catalog(ctx_for("hub_employee", language=language))
    assert VOID_ORDERED in tools  # positive control: a manager approves it for them, as on the till
    assert VOID_ORDERED in [op.name for op in assistant.relevance.found(tools, task, language)]
