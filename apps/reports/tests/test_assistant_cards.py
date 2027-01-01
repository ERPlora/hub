"""What the assistant does with the reports of the business from its chat: which operations are its tools, what each
card says it acts on (a report by its name, a block by what it asked and its report), the files it hands over, and a
report too long to be told at once, read on block by block."""

import base64
import json

import pytest
from live import assistant as shared
from live.errors import NotFound
from live.operations import get

from apps.reports.models import Block, Report
from base import assistant
from base import cards
from base.assistant import handed_files

from .conftest import CALCULATED_AT, HUB_DB, IMAGE, TABLE, ctx_for, person_ctx, run, saved

pytestmark = HUB_DB

READS = ("reports.report.detail", "reports.report.pdf", "reports.report.excel", "reports.block.csv", "reports.block.pinned")
WRITES = (
    "reports.report.create",
    "reports.report.save",
    "reports.report.rename",
    "reports.report.set_period",
    "reports.report.duplicate",
    "reports.report.delete",
    "reports.block.pin",
    "reports.block.unpin",
    "reports.block.duplicate",
    "reports.block.move",
    "reports.block.delete",
)
#: What only the open notebook uses: the answer to its own tool, those tools, what its suggested questions start from and
#: the kind of a chart, of which it offers only those its data takes.
#: And the calculation of a block, which waits on the isolated function longer than a turn may keep its transaction open.
OF_THE_NOTEBOOK = ("reports.block.run", "reports.tool.list", "reports.source.list", "reports.block.set_chart", "reports.block.recalculate")
A_MISSING_ID = "0192f0b2-3333-7000-8000-000000000003"


def block(report: Report, position: int = 1, request: str = "Top products", **fields) -> Block:
    return Block.objects.create(report=report, position=position, request=request, sources=[{"key": "sales"}], **fields)


def card(name: str, arguments: dict, ctx=None, language: str = "en") -> list[tuple]:
    """What the card of ``name`` says, a (label, value) each."""
    drawn = cards.card(get(name), arguments, language, ctx or ctx_for(language=language))
    return [(field["label"], field["value"]) for field in drawn["fields"]]


# Which are tools


@pytest.mark.parametrize("name", [*READS, *WRITES])
def test_what_a_person_does_with_their_reports_the_assistant_does(name):
    op = get(name)
    assert assistant.tools.is_tool(op)
    assert shared.description(op)


@pytest.mark.parametrize("name", OF_THE_NOTEBOOK)
def test_what_only_the_open_notebook_uses_is_no_tool_of_the_chat(name):
    assert not assistant.tools.is_tool(get(name))


def test_only_the_deletions_ask_to_type_a_word():
    assert {name for name in WRITES if shared.risk(get(name)) == "high"} == {
        "reports.report.delete",
        "reports.block.delete",
    }


# What the cards say


@pytest.mark.parametrize(
    ("name", "more", "said"),
    [
        ("reports.report.rename", {"title": "Christmas"}, [("Title", "Christmas")]),
        ("reports.report.save", {"title": "Christmas"}, [("Title", "Christmas")]),
        ("reports.report.duplicate", {}, []),
        ("reports.report.delete", {}, []),
        ("reports.report.set_period", {"period": "last_month"}, [("Period", "Last month")]),
        (
            "reports.report.set_period",
            {"period": "custom", "period_from": "2026-12-01", "period_to": "2026-12-05"},
            [("Period", "Custom"), ("Period from", "Dec 1, 2026"), ("Period to", "Dec 5, 2026")],
        ),
    ],
)
def test_the_card_of_a_write_on_a_report_says_it_by_its_name(name, more, said):
    assert card(name, {"id": str(saved("November").pk), **more}) == [("Report", "November"), *said]


@pytest.mark.parametrize(
    ("name", "more", "said"),
    [
        ("reports.block.pin", {}, []),
        ("reports.block.unpin", {}, []),
        ("reports.block.duplicate", {}, []),
        ("reports.block.delete", {}, []),
        ("reports.block.move", {"position": 2}, [("Position", 2)]),
    ],
)
def test_the_card_of_a_write_on_a_block_says_what_it_asked_and_its_report(name, more, said):
    asked = block(saved("November"))
    assert card(name, {"id": str(asked.pk), **more}) == [("Block", "Top products"), ("Report", "November"), *said]


def test_the_cards_speak_the_persons_language_and_name_a_report_without_a_name(ana):
    draft = Report.objects.create(created_by=ana.person)
    ctx = person_ctx(ana, language="es")
    assert card("reports.report.delete", {"id": str(draft.pk)}, ctx, "es") == [("Informe", "Informe sin nombre")]
    asked = block(draft)
    assert card("reports.block.delete", {"id": str(asked.pk)}, ctx, "es") == [
        ("Bloque", "Top products"),
        ("Informe", "Informe sin nombre"),
    ]


def test_the_card_of_a_new_report_says_its_name_and_its_period():
    assert card("reports.report.create", {"title": "Christmas", "period": "this_year"}) == [
        ("Title", "Christmas"),
        ("Period", "This year"),
    ]
    assert card("reports.report.create", {}) == [("Title", "Untitled report")]
    assert card("reports.report.create", {"period": ""}) == [("Title", "Untitled report"), ("Period", "All time")]


def test_the_card_of_a_report_opened_with_a_list_says_which_and_its_filters_as_its_screen_does():
    card_of = {"key": "sales", "params": {"status": "voided"}, "shown": ["Status: Voided"]}
    products = {"key": "inventory.product.list", "name": "Products"}
    drawn = dict(card("reports.report.create", {"title": "Voided", "sources": [card_of, products]}))
    assert drawn["Sources"] == ["Sales · Status: Voided", "Products"]


def test_a_filter_no_screen_put_in_words_is_never_said_as_if_there_were_none():
    unsaid = {"key": "sales", "params": {"status": "voided"}}
    assert dict(card("reports.report.create", {"title": "Voided", "sources": [unsaid]}))["Sources"] != ["Sales"]


def test_all_the_dates_are_said_by_their_name():
    report = saved("November")
    assert card("reports.report.set_period", {"id": str(report.pk), "period": ""}) == [
        ("Report", "November"),
        ("Period", "All time"),
    ]


@pytest.mark.parametrize("name", ["reports.report.delete", "reports.block.delete"])
def test_deleting_what_is_gone_draws_no_card(name):
    refused = cards.checked(ctx_for(), get(name), {"id": A_MISSING_ID})
    assert (refused.outcome, refused.code) == ("error", "not_found")


def test_another_persons_unsaved_notebook_is_not_named(ana, marta):
    draft = Report.objects.create(title="Hers", created_by=marta.person)
    with pytest.raises(NotFound):
        run("reports.report.find", {"id": str(draft.pk)}, person_ctx(ana))
    with pytest.raises(NotFound):
        run("reports.block.find", {"id": str(block(draft).pk)}, person_ctx(ana))


# The files it hands over


@pytest.fixture
def calculated(ana) -> Block:
    return block(
        saved("November"), status="done", outputs=[TABLE], calculated_at=CALCULATED_AT, calculated_by=ana.person
    )


def test_the_csv_of_a_block_is_handed_with_the_mark_excel_needs(ana, calculated):
    handed = handed_files.run(person_ctx(ana), get("reports.block.csv"), json.dumps({"id": str(calculated.pk)}))
    assert (handed.file["filename"], handed.file["content_type"]) == ("Top products.csv", "text/csv")
    text = base64.b64decode(handed.file["content"]).decode("utf-8")
    assert text.startswith(f"{handed_files.BOM}Product,Day,At,Paid,Note\n")
    assert "Espresso" not in handed.content and "Top products.csv" in handed.content


@pytest.mark.parametrize(
    ("name", "filename", "starts"),
    [("reports.report.pdf", "November.pdf", b"%PDF"), ("reports.report.excel", "November.xlsx", b"PK")],
)
def test_a_report_is_handed_as_its_file(ana, calculated, name, filename, starts):
    handed = handed_files.run(person_ctx(ana), get(name), json.dumps({"id": str(calculated.report_id)}))
    assert handed.file["filename"] == filename
    assert base64.b64decode(handed.file["content"]).startswith(starts)
    assert handed.file["content"] not in handed.content


# A report too long to be told at once


def test_a_report_too_long_to_be_told_at_once_is_read_on_to_its_last_block(ana):
    report = saved("November")
    heavy = {**IMAGE, "data": "x" * 100_000}
    done = {"status": "done", "calculated_at": CALCULATED_AT, "calculated_by": ana.person}
    block(report, 1, "Sales", outputs=[{"type": "text", "text": "You sold 10."}], **done)
    block(report, 2, "Weather map", outputs=[heavy], **done)
    block(report, 3, "Tickets", outputs=[{"type": "text", "text": "You made 4 tickets."}], **done)

    read, offset = [], 0
    while offset < 3:
        asked = json.dumps({"id": str(report.pk), "offset": offset})
        answer = json.loads(assistant.tools.run(person_ctx(ana), get("reports.report.detail"), asked).content)
        read += [item["request"] for item in answer["blocks"]]
        offset = len(read)
    assert read == ["Sales", "Weather map", "Tickets"]
    assert "You made 4 tickets." in json.dumps(answer)


def test_the_screen_reads_a_report_whole(ana):
    report = saved("November")
    for position in (1, 2, 3):
        block(report, position, f"Block {position}")
    assert [item.position for item in run("reports.report.detail", {"id": str(report.pk)}).blocks] == [1, 2, 3]
