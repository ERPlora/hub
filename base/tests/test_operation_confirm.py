"""What is settled before a write runs on a person's yes reads the same said beside the operation (``confirm=``) as in its
``ai=``, which tells only a model and may be left out."""

from dataclasses import replace

import pytest
from live import assistant as shared
from live.checks import check_ai_declared, check_assistant_asks
from live.confirm import KEYS, Confirm
from live.operations import Hidden, Operation, get, registry
from ninja import Schema

from base import acting_alone, cards, operation_words
from base.assistant.checks import check_checks, check_previews
from base.operations_catalog import _contract
from base.permissions import VIEW_HOME
from base.services.operation_check import approved_as
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.test_services_operation_check import UNKNOWN, asking, check

__all__ = ["in_business_a"]


def moved(op: Operation) -> Operation:
    """``op`` with what its ``ai=`` says of the yes said in ``confirm=``, and nothing for a model."""
    return replace(op, ai=None, confirm=op.confirmation)


def read(op: Operation) -> tuple:
    """Everything that reads how ``op`` is confirmed."""
    return (
        shared.risk(op),
        shared.preview_of(op),
        cards.check_of(op),
        approved_as(op),
        acting_alone.yes_permission(op),
        op.confirmation,
    )


def test_every_declaration_of_the_hub_reads_the_same_out_of_ai():
    told = {name: op for name, op in registry.items() if isinstance(op.ai, dict) and set(op.ai) & set(KEYS)}
    assert {key for op in told.values() for key in op.ai if key in KEYS} == set(KEYS)
    assert [name for name, op in told.items() if read(moved(op)) != read(op)] == []
    lost = [(name, key) for name, op in told.items() for key in KEYS if key in op.ai and op.ai[key] != getattr(op.confirmation, key)]
    assert lost == []


def test_no_operation_needs_ai(monkeypatch):
    """The checks at the start of the Hub take any operation with nothing for a model, if its docstring says what it does
    (``tests/test_guardrails_api_descriptions.py``)."""
    for name, op in list(registry.items()):
        monkeypatch.setitem(registry, name, moved(op))
    problems = [*check_previews(), *check_checks(), *check_ai_declared(), *check_assistant_asks()]
    assert [problem.msg for problem in problems if not problem.msg.endswith("without a description.")] == []


@HUB_DB
@pytest.mark.parametrize(
    ("write", "data"),
    [
        ("customer.tag.delete", {"id": UNKNOWN}),
        ("sale.order.void", {"order_id": UNKNOWN}),
        ("base.device.remove", {"id": UNKNOWN}),
        ("inventory.product.create", {"name": "Café", "price": 150}),
    ],
)
def test_the_browser_s_assistant_hears_the_same_of_a_write_without_ai(monkeypatch, in_business_a, write, data):
    def heard() -> tuple:
        op = get(write)
        ctx = replace(asking(), language="es")
        failure, will_do = cards.will_do(ctx, op, data)
        return (
            check(write, data),
            check(write, data, frozenset({VIEW_HOME})),
            failure and failure.content,
            will_do,
            cards.card(op, data, "es", ctx),
            operation_words.risk_of(write),
            operation_words.words_of(write),
            _contract(op),
        )

    before = heard()
    monkeypatch.setitem(registry, write, moved(get(write)))
    assert get(write).ai is None
    assert heard() == before


class LinesIn(Schema):
    lines: list[dict[str, str]]


def test_the_card_says_a_write_and_its_lines_in_the_words_confirm_names():
    def words_of(ctx, lines: list) -> list[str]:
        return [line["said"] for line in lines]

    def summed_up(ctx, arguments: dict, fields: list[dict]) -> list[dict]:
        return [*fields, {"name": "sum", "value": len(arguments["lines"])}]

    write = replace(
        get("demo.item.create"), ai=None, input=LinesIn, confirm=Confirm(items={"lines": words_of}, summary=summed_up)
    )
    said = cards.card(write, {"lines": [{"said": "Café"}, {"said": "Té"}]}, "es", asking())["fields"]
    assert [(field["name"], field["value"]) for field in said] == [("lines", ["Café", "Té"]), ("sum", 2)]


def test_what_is_not_for_models_is_hidden_as_what_says_it_in_ai():
    op = get("base.operation.check")
    assert op.ai_spec() == Hidden("system")
    assert replace(op, ai=None, not_for_models="system").ai_spec() == op.ai_spec()
