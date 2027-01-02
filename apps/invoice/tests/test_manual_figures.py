"""The card of a manual invoice asked of the assistant (INVOICE-F03): before the word is typed, «What will happen» says
the invoice that will be born — the next number of its series (not taken), its date, its base, tax and total and, with
a withholding, what is withheld and what is collected —, computed as issuing it computes them. An issued invoice is
never edited: the person sees the total before saying yes, not after."""

import datetime as dt
import json

import pytest
from live import assistant as shared
from live.errors import OperationError
from live.operations import get

from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.tests.conftest import B, HUB_DB, ISSUER, ctx_for, run
from base import assistant
from base import cards
from base.tenancy.context import use_hub
from base.tests.assistant_context import before_its_card

pytestmark = HUB_DB

CREATE = "invoice.invoice.create"
PREVIEWED = ["next_number", "issue_date", "base_amount", "tax_amount", "total_amount", "withholding_amount", "payable_amount"]
RECIPIENT = {"customer_name": "Bodas Sur QA SL", "customer_tax_id": "B12345674", "customer_address": "Calle Alcalá 200, 28028 Madrid"}
# 30 menus at 25 € and the room at 150 €, VAT included, said to the model: it sends the prices without VAT, rounded to
# the cent, and the invoice comes to 900.09 €, not 900.00 €.
BIRTHDAY = [
    {"description": "Menú cumpleaños", "quantity": "30", "unit_price": 2273, "tax_rate": "10"},
    {"description": "Alquiler del salón", "quantity": "1", "unit_price": 12397, "tax_rate": "21"},
]
HOUR = [{"description": "Montaje", "quantity": "1", "unit_price": 10000, "tax_rate": "21"}]
# One cent over the 3,000 € a ticket goes up to.
OVER_THE_TICKET_LIMIT = [{"description": "Curso", "quantity": "1", "unit_price": 247935, "tax_rate": "21"}]


def preview_of(arguments: dict, language: str = "es", ctx=None) -> list[dict]:
    failure, preview = before_its_card(ctx or ctx_for(language=language), get(CREATE), arguments)
    assert failure is None
    return preview


def shown(preview: list[dict]) -> list[tuple]:
    return [(field["name"], field["kind"], field["value"]) for field in preview]


def said_date(iso: str, language: str = "es") -> str:
    """A date as the card of a manual invoice says the one it is given."""
    card = cards.card(get(CREATE), {"issue_date": iso}, language)
    return {field["name"]: field["value"] for field in card["fields"]}["issue_date"]


def test_the_card_of_a_manual_invoice_shows_what_its_preview_reads():
    assert shared.preview_of(get(CREATE)) == {"operation": "invoice.invoice.create_preview", "fields": PREVIEWED}
    # The preview is the card's, not a tool the model asks for: issuing is what it asks.
    assert not assistant.tools.is_tool(get("invoice.invoice.create_preview"))


def test_without_date_nor_series_the_card_says_today_the_next_number_and_the_total(issuer, today):
    preview = preview_of({"lines": BIRTHDAY, **RECIPIENT})

    assert shown(preview) == [
        ("next_number", "text", f"FACT-{today.year}-000001"),
        ("issue_date", "text", said_date(today.isoformat())),
        ("base_amount", "money", 80587),
        ("tax_amount", "money", 9422),
        ("total_amount", "money", 90009),
    ]
    assert [field["label"] for field in preview] == ["Siguiente número", "Fecha de emisión", "Base imponible", "Impuesto", "Total"]
    english = preview_of({"lines": BIRTHDAY, **RECIPIENT}, "en")
    assert [field["label"] for field in english] == ["Next number", "Issue date", "Tax base", "Tax", "Total"]
    # Numbering is never optimistic: reading it takes no number, nor even opens the year's series.
    assert not InvoiceSeries.objects.exists()
    assert not Invoice.objects.exists()


def test_a_withholding_adds_what_is_withheld_and_what_is_collected(issuer, today):
    preview = preview_of({"lines": HOUR, "withholding_rate": 15, **RECIPIENT})

    assert shown(preview)[2:] == [
        ("base_amount", "money", 10000),
        ("tax_amount", "money", 2100),
        ("total_amount", "money", 12100),
        ("withholding_amount", "money", 1500),
        ("payable_amount", "money", 10600),
    ]
    assert [field["label"] for field in preview][-2:] == ["Retención de IRPF", "Total a pagar"]
    english = preview_of({"lines": HOUR, "withholding_rate": 15, **RECIPIENT}, "en")
    assert [field["label"] for field in english][-2:] == ["IRPF withholding", "Amount due"]


def test_the_date_and_the_series_said_are_the_ones_the_card_shows(issuer, today):
    yesterday = today - dt.timedelta(days=1)
    preview = preview_of({"lines": HOUR, "issue_date": yesterday.isoformat(), "series_code": "ticket"})

    assert shown(preview)[:2] == [
        ("next_number", "text", f"TICKET-{yesterday.year}-000001"),
        ("issue_date", "text", said_date(yesterday.isoformat())),
    ]


def test_a_date_before_the_first_year_of_its_series_shows_the_number_that_year_is_born_with(issuer, today):
    last_year = today.year - 1
    run("invoice.series.create", {"code": "PROY", "invoice_type": "F1", "year": today.year, "prefix": "P"})

    preview = preview_of({"lines": HOUR, "issue_date": f"{last_year}-12-31", "series_code": "PROY", **RECIPIENT})

    assert shown(preview)[0] == ("next_number", "text", f"P-{last_year}-000001")
    assert not InvoiceSeries.objects.filter(year=last_year).exists()


def test_without_series_the_card_numbers_it_in_the_default_one_of_its_year(issuer, today):
    run("invoice.series.create", {"code": "EVT", "invoice_type": "F1", "year": today.year, "is_default": True})
    first = run(CREATE, {"lines": HOUR, **RECIPIENT})

    preview = preview_of({"lines": HOUR, **RECIPIENT})

    assert first.number == f"EVT-{today.year}-000001"
    assert shown(preview)[0] == ("next_number", "text", f"EVT-{today.year}-000002")


def test_an_invoice_of_another_business_does_not_move_the_number_the_card_says(issuer, hub_b, today):
    with use_hub(hub_b):
        run("invoice.issuer.update", ISSUER, ctx_for(scope=B))
        run(CREATE, {"lines": HOUR, **RECIPIENT}, ctx_for(scope=B))

    assert shown(preview_of({"lines": HOUR, **RECIPIENT}))[0] == ("next_number", "text", f"FACT-{today.year}-000001")


# ── What the card of issuing refuses before it is drawn ──────────────────────────────────────────────────────────────


def call(arguments: dict) -> dict:
    return {"call_id": "c1", "name": shared.tool_name(CREATE), "arguments": json.dumps(arguments)}


#: What issuing refuses, and the card refuses before it: nothing is confirmed blind.
REFUSED = [
    ({"lines": HOUR, "series_code": "TICKET", "withholding_rate": 15}, "invoice.withholding_on_ticket"),
    ({"lines": HOUR, "issue_date": "2999-01-01", **RECIPIENT}, "invoice.issue_date_in_future"),
    ({"lines": HOUR, "series_code": "RECT", **RECIPIENT}, "invoice.series_not_issuable"),
    ({"lines": OVER_THE_TICKET_LIMIT, "series_code": "TICKET"}, "invoice.ticket_over_limit"),
]


# ── As the assistant of the browser reads it, before its card ────────────────────────────────────────────────────────


def browser_preview(arguments: dict) -> list[dict]:
    """«What will happen» on the card of the assistant that works from the browser, which asks the Hub for it."""
    op = get("base.operation.preview")
    data = op.input(operation=CREATE, input=json.dumps(arguments))
    return op(ctx_for(language="es"), data).model_dump(mode="json")["preview"]


def test_the_browser_s_card_says_the_invoice_the_server_s_card_says(issuer, today):
    previewed = browser_preview({"lines": BIRTHDAY, **RECIPIENT})

    assert previewed == preview_of({"lines": BIRTHDAY, **RECIPIENT})
    assert shown(previewed)[0] == ("next_number", "text", f"FACT-{today.year}-000001")
    assert not InvoiceSeries.objects.exists()
    assert not Invoice.objects.exists()


@pytest.mark.parametrize(("arguments", "code"), REFUSED)
def test_what_issuing_would_refuse_draws_no_card_in_the_browser_either(issuer, arguments, code):
    with pytest.raises(OperationError) as refused:
        browser_preview(arguments)

    assert (refused.value.status, refused.value.code) == (409, code)
    assert not Invoice.objects.exists()
