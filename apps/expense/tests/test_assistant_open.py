"""What a person does on the screens of Expenses, the assistant does too: the bank, the uploads, the documents and the
reads of each screen are its tools, and the card of each write says on what it acts, by its name and never by an id."""

import base64

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import get

from apps.expense.tests.conftest import (
    HUB_DB,
    ctx_for,
)
from base import assistant
from base.screen_lists import SCREEN_LISTS
from base.tests.test_assistant_screen_names import closed_lists

pytestmark = HUB_DB

GONE = "0190d1a3-0000-7000-8000-000000000000"
CHARGE = {"es": "RECIBO IBERDROLA CLIENTES · 15 oct 2026 · 121,00\xa0€", "en": "RECIBO IBERDROLA CLIENTES · Oct 15, 2026 · €121.00"}
#: What the screens of Expenses do that the assistant did not.
OPENED = (
    "expense.balance.payable",
    "expense.charge.candidates",
    "expense.charge.link",
    "expense.charge.list",
    "expense.charge.mark_needed",
    "expense.charge.mark_not_needed",
    "expense.charge.summary",
    "expense.charge.unmatch",
    "expense.charge.upload_invoice",
    "expense.expense.file",
    "expense.expense.statuses",
    "expense.expense.totals",
    "expense.expense.upload",
    "expense.folder.list",
    "expense.reading.retry",
    "expense.settings.get",
    "expense.statement.delete",
    "expense.statement.import",
    "expense.statement.list",
    "expense.statement.upload",
)


def said(card: dict) -> dict:
    """What a card says of each datum, by its label."""
    return {field["label"]: field["value"] for field in card["fields"] if field["kind"] != "empty"}


def attaching(name: str, content: bytes) -> dict:
    file = {"type": "input_file", "filename": name, "mime_type": "application/pdf", "data": base64.b64encode(content).decode()}
    return {"role": "user", "content": [{"type": "text", "text": "guárdame esto"}, file]}


@pytest.mark.parametrize("name", OPENED)
def test_what_a_screen_does_is_a_tool_that_says_what_it_does(name):
    assert assistant.tools.is_tool(get(name))
    assert len(shared.description(get(name))) > 60


def test_only_the_owner_and_the_administrator_are_offered_the_bank():
    offered = {op.name for op in assistant.tools.catalog(ctx_for("hub_admin")).values()}
    manager = {op.name for op in assistant.tools.catalog(ctx_for("hub_manager")).values()}
    bank = {name for name in OPENED if name.startswith(("expense.charge.", "expense.statement."))}
    assert bank <= offered
    assert not bank & manager


@pytest.mark.parametrize(("name", "path"), [("expense.expense.file", "preview"), ("expense.folder.list", "files[].preview")])
def test_the_model_reads_the_kind_of_a_document_in_the_words_of_the_files_screen(name, path):
    op = get(name)
    [kind] = [closed for closed in closed_lists(op) if closed.path == path]
    with translation.override("es"):
        named = {code: shared.screen_name(op, kind.name, kind.mark, code) for code in kind.values}
        assert named == {code: str(label) for code, label in SCREEN_LISTS["file_preview"]}
        assert named["table"] == "Hoja de cálculo"
