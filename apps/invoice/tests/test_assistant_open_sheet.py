"""With a quote's or a manual invoice's sheet open, what the person asks the assistant to add goes on that sheet
(INVOICE-F40): beside the sheet's own tool, a turn offers none of the Hub's writes the words would bring, even when
the item is named like a service of the catalogue or like a line of an open sale. Asked expressly to do it elsewhere,
the model looks for the write that does it, and the next round offers it.
"""

import json

import pytest
from live import assistant as shared
from live.context import OperationContext
from live.operations import get, registry

from apps.invoice.tests.conftest import HUB_DB
from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import A

pytestmark = HUB_DB

#: The tool the open sheet offers (``apps/invoice/frontend/lib/sheetProposalTool.ts``), as the turn receives it.
SHEET = {
    "name": "invoice_sheet_propose",
    "description": "Proposes rows on the quote or manual invoice the person has open on its sheet.",
    "parameters": {"type": "object", "properties": {"rows": {"type": "array"}}},
}
#: What a hair salon's owner asked with a quote open, and the Hub's writes those words bring without a sheet.
ASKED = [
    ("añade una partida de tratamiento de keratina de 45 €", "service__service__create"),
    ("añade una línea de tratamiento de keratina a 45 €", "sale__order__add_line"),
]


@pytest.fixture
def owner_asks(make_user):
    """``owner_asks(messages, page_tools)``: what a turn of the owner of business A, with every app on, offers the
    model."""
    user = make_user("sheet-owner", role=Membership.Role.OWNER)
    ctx = OperationContext(scope=A, actor=user, permissions=access_for(user, A), language="es")
    turn = get("base.assistant.turn")

    def ask(messages: list[dict], page_tools: list[dict]) -> list[str]:
        data = turn.input.model_validate({"messages": messages, "page_tools": page_tools})
        return [tool["name"] for tool in turn(ctx, data).model_dump(mode="json")["tools"]]

    return ask


def hubs_writes(names: list[str]) -> list[str]:
    kinds = {shared.tool_name(op.name): op.kind for op in registry.values()}
    return [name for name in names if kinds.get(name) == "command"]


@pytest.mark.parametrize(("phrase", "write"), ASKED, ids=["named like a service", "named like a line of a sale"])
def test_with_the_sheet_open_no_write_of_the_hub_competes_with_it(owner_asks, phrase, write):
    asked = [{"role": "user", "content": phrase}]
    assert write in owner_asks(asked, [])  # without the sheet, the words bring it
    beside = owner_asks(asked, [SHEET])
    assert (hubs_writes(beside), beside[-1]) == ([], SHEET["name"])


def test_asked_expressly_the_write_the_model_searched_for_comes(owner_asks):
    search = {"id": "s1", "type": "function", "function": {"name": "base__assistant__find_tools"}}
    search["function"]["arguments"] = json.dumps({"query": "create a service"})
    messages = [
        {"role": "user", "content": "da de alta en Servicios el tratamiento de keratina a 45 €"},
        {"role": "assistant", "content": "", "tool_calls": [search]},
        {"role": "tool", "tool_call_id": "s1", "content": "{}"},
    ]
    assert "service__service__create" in owner_asks(messages, [SHEET])
