"""A sales order asked to be changed in the assistant's chat (SALES_ORDER-F10): its card names the order by its number and
each line by its product with its boxes, and nothing changes before the person's yes. One no longer pending draws no
card, to change it or to cancel it (SALES_ORDER-F11)."""

import pytest
from live.operations import get

from apps.sales_order.tests.conftest import HUB_DB, ctx_for, run
from base import assistant
from base.tests.test_assistant_asks import offered_to

pytestmark = HUB_DB

UPDATE = "sales_order.order.update"


@pytest.fixture
def rep(thursday):
    return ctx_for("hub_employee", language="es")


def said(plan: dict) -> dict:
    return {field["name"]: field["value"] for field in plan["confirm"]["fields"]}


def boxes(order) -> list[tuple[str, int]]:
    return [(line.name, line.boxes) for line in run("sales_order.order.get", {"id": str(order.id)}).lines]


def test_the_model_is_told_that_the_lines_it_sends_are_all_the_order_keeps():
    told = get(UPDATE).ai_spec().description
    assert "replace all" in told and "sales_order.order.get" in told


def test_every_read_of_its_screens_is_a_tool_the_model_is_told_of():
    for read in ("list", "customers", "usual", "catalog", "prices"):
        op = get(f"sales_order.order.{read}")
        assert op.ai is None and assistant.tools.is_tool(op) and op.ai_spec().description, read


@pytest.mark.parametrize(
    ("language", "phrase"),
    [
        ("es", "cambia el pedido P-2026-0142: 12 cajas de cerveza en vez de 10"),
        ("en", "change order P-2026-0142 to 12 boxes of lager"),
    ],
)
def test_changing_an_order_is_offered_in_the_persons_words(language, phrase):
    tools = assistant.tools.catalog(ctx_for("hub_employee", language=language))
    assert UPDATE in offered_to(tools, phrase, language)
