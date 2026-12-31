"""The assistant's card for a write of invoice: in Spanish, every datum it sends by the name the Facturas screens give
it, never by the title pydantic makes up from the field («Duplicate», «Lines», «Next Number»). The card is base's
(``base.assistant.cards.card``); the names are invoice's: the titles of its schemas and the ``verbose_name`` of its models,
with their Spanish in its catalog."""

import datetime as dt
import json
import uuid
from pathlib import Path

import pytest
from django.apps import apps
from django.utils import timezone, translation
from live import assistant as shared
from live.context import OperationContext, Scope, system_context
from live.operations import get, registry

from apps.invoice import queries, schemas
from apps.invoice.models import Invoice, InvoiceSeries, InvoiceType
from apps.invoice.tests.conftest import HUB_DB, ISSUER, ctx_for, run
from base import assistant
from base.tenancy.context import use_hub
from base.tests.test_assistant import technical_names
from base.tests.test_assistant_card_values_references import AN_ID
from base.tests.test_services_assistant import answered, waiting

LOCALE = Path(apps.get_app_config("invoice").path) / "frontend/locale"
SCREENS = json.loads((LOCALE / "es.json").read_text())["invoice"]
SCREENS_EN = json.loads((LOCALE / "en.json").read_text())["invoice"]


def labels(card: dict) -> list[str]:
    return [field["label"] for field in card["fields"]]


def invoice_writes() -> list:
    return [op for op in registry.values() if op.app_label == "invoice" and op.kind == "command" and assistant.tools.is_tool(op)]


def test_no_datum_of_a_write_of_invoice_reaches_a_spanish_card_by_its_technical_name():
    """Every write of invoice the assistant may ask for, with all its data: each datum by a name of its own in Spanish,
    never the one pydantic makes up."""
    writes = invoice_writes()
    # Positive control: the registry has invoice's writes, those that send the data this fix names among them.
    assert {
        "invoice.invoice.create",
        "invoice.invoice.create_from_sale",
        "invoice.invoice.print",
        "invoice.invoice.rectify",
        "invoice.invoice.rectify_from_refund",
        "invoice.invoice.rectify_from_void",
        "invoice.series.create",
        "invoice.series.update",
    } <= {op.name for op in writes}
    assert technical_names(writes) == {}


def test_the_card_names_a_reprint_as_the_paper_stamps_it():
    print_ = get("invoice.invoice.print")
    assert labels(assistant.cards.card(print_, {"number": "F-1", "duplicate": True}, "es")) == ["Número", SCREENS["paper"]["copy"]]
    assert labels(assistant.cards.card(print_, {"number": "F-1", "duplicate": True}, "en")) == ["Number", SCREENS_EN["paper"]["copy"]]


def test_the_card_names_the_kind_of_a_rectification_as_its_form_does():
    # The invoice by its number: one named by its id is said by its number, read as the person (below).
    rectify = get("invoice.invoice.rectify")
    arguments = {"number": "FACT-2026-000001", "rectification_type": "R4"}
    assert labels(assistant.cards.card(rectify, arguments, "es")) == ["Número", SCREENS["rectify"]["type"]]
    assert labels(assistant.cards.card(rectify, arguments, "en")) == ["Number", SCREENS_EN["rectify"]["type"]]


def test_the_card_names_the_lines_of_a_manual_invoice():
    lines = [{"description": "Corte", "quantity": "1", "unit_price": 1500, "tax_rate": "21"}]
    create = get("invoice.invoice.create")
    assert labels(assistant.cards.card(create, {"lines": lines}, "es")) == ["Líneas"]
    assert labels(assistant.cards.card(create, {"lines": lines}, "en")) == ["Lines"]


@pytest.mark.parametrize(
    ("language", "named", "said"),
    [
        ("es", ["Fecha de emisión", "Vencimiento"], {"issue_date": "23 nov 2026", "due_date": "23 dic 2026"}),
        ("en", ["Issue date", "Due date"], {"issue_date": "Nov 23, 2026", "due_date": "Dec 23, 2026"}),
    ],
)
def test_the_card_of_a_manual_invoice_says_its_two_dates(language, named, said):
    card = assistant.cards.card(get("invoice.invoice.create"), {"issue_date": "2026-11-23", "due_date": "2026-12-23"}, language)
    assert (labels(card), values(card)) == (named, said)


@pytest.mark.parametrize(
    ("language", "named"), [("es", "Retención de IRPF (%)"), ("en", "IRPF withholding (%)")]
)
def test_the_card_of_a_manual_invoice_says_its_withholding(language, named):
    card = assistant.cards.card(get("invoice.invoice.create"), {"withholding_rate": 15}, language)
    assert (labels(card), values(card)) == ([named], {"withholding_rate": 15})


def test_the_assistant_may_only_ask_for_the_withholdings_of_the_list():
    schema = get("invoice.invoice.create").input.model_json_schema()["properties"]["withholding_rate"]
    [rates] = [choice["enum"] for choice in schema["anyOf"] if "enum" in choice]
    assert rates == [15, 7, 1, 19]


def test_the_card_names_a_series_next_number_as_its_form_does():
    for name in ("invoice.series.create", "invoice.series.update"):
        assert labels(assistant.cards.card(get(name), {"next_number": 120}, "es")) == [SCREENS["series"]["form"]["nextNumber"]]
        assert labels(assistant.cards.card(get(name), {"next_number": 120}, "en")) == [SCREENS_EN["series"]["form"]["nextNumber"]]


# ── Rectifying by asking the assistant (INVOICE-F08) ──────────────────────────────────────────────────────────────
# Against the Hub's real assistant turn (``base.assistant.turn``): «rectifica la factura … porque el precio estaba mal»
# offers the preview and the rectification; the preview (``invoice.invoice.rectification_preview``) is a read, so it
# runs by itself and goes back to the model with the rectifying invoice that would be born (no number taken); the
# rectification is a dangerous write: it waits on its card and issues only after the person types the word.

REASON = "el precio estaba mal"


def ask():
    """The person's request, about the first invoice of the year the test runs in."""
    return {"role": "user", "content": f"rectifica la factura FACT-{timezone.localdate().year}-000001 porque {REASON}"}


def call(name, arguments, call_id="c1"):
    return {"call_id": call_id, "name": shared.tool_name(name), "arguments": json.dumps(arguments)}


def asked(*calls):
    """The model's message that asked for ``calls``, as the browser keeps it."""
    return {
        "role": "assistant",
        "content": "",
        "tool_calls": [
            {"id": c["call_id"], "type": "function", "function": {"name": c["name"], "arguments": c["arguments"]}}
            for c in calls
        ],
    }


def turn(*calls, role="hub_admin", decision=None):
    """A turn of the assistant of a person with ``role``, in Spanish, answering the model's ``calls``."""
    data = {"messages": [ask(), *([asked(*calls)] if calls else [])], "pending": list(calls), "decision": decision}
    return run("base.assistant.turn", data, ctx_for(role, language="es")).model_dump(mode="json")


def an_invoice():
    line = {"description": "Corte", "quantity": "1", "unit_price": 10000, "tax_rate": "21"}
    return run(
        "invoice.invoice.create",
        {"lines": [line], "customer_name": "Talleres Pérez SL", "customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"},
    )


def rectifications():
    return Invoice.objects.filter(invoice_type__startswith="R")


@HUB_DB
def test_rectifying_an_invoice_offers_the_preview_and_the_rectification(issuer):
    names = [tool["name"] for tool in turn()["tools"]]
    assert {"invoice__invoice__rectification_preview", "invoice__invoice__rectify"} <= set(names)


def test_the_rectification_tells_the_assistant_to_read_its_preview_first_and_to_name_that_invoice():
    rectify = get("invoice.invoice.rectify")
    assert "invoice.invoice.rectification_preview" in shared.description(rectify)
    assert shared.risk(rectify) == "high"
    # The preview is a read the assistant may run by itself: never a card, never a change.
    seen = get("invoice.invoice.rectification_preview")
    assert (seen.kind, assistant.tools.is_tool(seen), seen.permission) == ("query", True, rectify.permission)


def on_screen(invoice_type: str) -> str:
    """An invoice's type as the person reads it in Spanish: the model reads that name, never the code alone."""
    with translation.override("es"):
        return str(InvoiceType(invoice_type).label)


@HUB_DB
def test_the_preview_runs_by_itself_and_tells_the_model_the_invoice_that_would_be_born(issuer, today):
    original = an_invoice()
    plan = turn(call("invoice.invoice.rectification_preview", {"number": original.number, "reason": REASON}))
    assert plan["confirm"] is None
    assert [(row["name"], row["kind"], row["outcome"]) for row in plan["executed"]] == [
        ("invoice.invoice.rectification_preview", "query", "ok")
    ]
    told = json.loads(plan["append"][0]["content"])
    assert (told["original"]["number"], told["invoice_type"], told["reason"], told["next_number"]) == (
        original.number,
        on_screen("R1"),
        REASON,
        f"RECT-{today.year}-000001",
    )
    assert (told["base_amount"], told["tax_amount"], told["total_amount"]) == ("-100,00\xa0€", "-21,00\xa0€", "-121,00\xa0€")
    assert Invoice.objects.get(pk=original.id).status == "issued"
    assert not rectifications().exists()
    assert not InvoiceSeries.objects.filter(code="RECT").exists()


@HUB_DB
def test_what_cannot_be_rectified_the_preview_says_why_in_the_persons_language_and_no_card_comes(issuer):
    original = an_invoice()
    rect = run("invoice.invoice.rectify", {"number": original.number, "reason": "x"}).invoice
    # The person's request is in Spanish: what the model is told, and says, is why in Spanish.
    with translation.override("es"):
        plan = turn(call("invoice.invoice.rectification_preview", {"number": rect.number, "reason": REASON}))
        why = str(queries.rectifying.CANNOT_RECTIFY_RECTIFICATION)
    assert plan["confirm"] is None
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [
        ("error", "invoice.cannot_rectify_rectification")
    ]
    assert json.loads(plan["append"][0]["content"])["error"]["message"] == why != str(queries.rectifying.CANNOT_RECTIFY_RECTIFICATION)
    assert rectifications().count() == 1


@HUB_DB
def test_the_rectification_waits_on_its_dangerous_card_naming_the_invoice_and_the_reason(issuer):
    original = an_invoice()
    rectify = call("invoice.invoice.rectify", {"number": original.number, "reason": REASON})
    plan = turn(rectify)
    card = plan["confirm"]
    assert (card["operation"], card["risk"], card["confirm_word"], card["blocked"]) == (
        "invoice.invoice.rectify",
        "high",
        "CONFIRMAR",
        False,
    )
    assert [(field["name"], field["value"]) for field in card["fields"]] == [
        ("number", original.number),
        ("reason", REASON),
    ]
    assert waiting(plan) == [rectify]
    assert not rectifications().exists()


@HUB_DB
def test_typing_the_word_issues_the_rectification_the_preview_said(issuer, today):
    original = an_invoice()
    seen = run("invoice.invoice.rectification_preview", {"number": original.number, "reason": REASON})
    rectify = call("invoice.invoice.rectify", {"number": seen.original.number, "reason": REASON})
    plan = answered(rectify, decision={"call_id": "c1", "accepted": True, "typed": " confirmar "}, turn_of=turn)
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("ok", "")]
    rect = rectifications().get()
    assert (rect.rectifies_id, rect.number, rect.invoice_type, rect.total_amount, rect.issue_date, rect.created_by) == (
        original.id,
        seen.next_number,
        seen.invoice_type,
        seen.total_amount,
        today,
        "tester",
    )
    assert Invoice.objects.get(pk=original.id).status == "cancelled"


@HUB_DB
@pytest.mark.parametrize(
    "decision",
    [
        {"call_id": "c1", "accepted": False},
        {"call_id": "c1", "accepted": True, "typed": "sí"},
        {"call_id": "c1", "accepted": False, "stop": True},
    ],
    ids=["cancel", "wrong-word", "cancel-all"],
)
def test_without_the_word_nothing_is_issued_and_the_original_stays_issued(issuer, decision):
    original = an_invoice()
    plan = turn(call("invoice.invoice.rectify", {"number": original.number, "reason": REASON}), decision=decision)
    assert [row["outcome"] for row in plan["executed"]] == ["cancelled"]
    assert Invoice.objects.get(pk=original.id).status == "issued"
    assert not rectifications().exists()
    assert not InvoiceSeries.objects.filter(code="RECT").exists()


@HUB_DB
def test_a_rectification_dated_another_day_is_refused_even_with_the_word_typed(issuer, today):
    original = an_invoice()
    yesterday = str(today - dt.timedelta(days=1))
    rectify = call("invoice.invoice.rectify", {"number": original.number, "reason": REASON, "issue_date": yesterday})
    plan = answered(rectify, decision={"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"}, turn_of=turn)
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("error", "invoice.rectify_date_not_allowed")]
    assert Invoice.objects.get(pk=original.id).status == "issued"
    assert not rectifications().exists()


# ── What rectifying will do, on its card (BASE-F98's hook) ─────────────────────────────────────────────────────────
# The card of the rectification lists not only what it sends (the number and the reason) but the rectifying invoice it
# issues: through base's hook it shows, before the word is typed, what invoice.invoice.rectification_preview answers
# for the person: the type, the next number of the series (NOT taken) and the amounts in negative, as money.

PREVIEWED = ["invoice_type", "next_number", "base_amount", "tax_amount", "total_amount"]


def name_of(code: str, language: str) -> str:
    """The name the models give a kind of invoice in ``language``: the one the card says it by."""
    with translation.override(language):
        return str(InvoiceType(code).label)


def preview_of(number: str, language: str) -> list[dict]:
    failure, preview = assistant.cards.preview(
        ctx_for(language=language), get("invoice.invoice.rectify"), {"number": number, "reason": REASON}
    )
    assert failure is None
    return preview


def card_labels(screens: dict) -> list[str]:
    """The five data by the names the Facturas screens give them: the form of Rectificar, the series and the paper."""
    return [
        screens["rectify"]["type"],
        screens["series"]["form"]["nextNumber"],
        screens["paper"]["taxBase"],
        screens["paper"]["tax"],
        screens["detail"]["totals"]["total"],
    ]


@HUB_DB
def test_the_rectification_card_shows_the_rectifying_invoice_with_its_amounts_in_negative_as_money(issuer, today):
    original = an_invoice()
    preview = preview_of(original.number, "es")
    assert [(field["name"], field["kind"], field["value"]) for field in preview] == [
        ("invoice_type", "text", name_of("R1", "es")),
        ("next_number", "text", f"RECT-{today.year}-000001"),
        ("base_amount", "money", -10000),
        ("tax_amount", "money", -2100),
        ("total_amount", "money", -12100),
    ]
    assert [field["label"] for field in preview] == card_labels(SCREENS)
    assert [field["label"] for field in preview_of(original.number, "en")] == card_labels(SCREENS_EN)
    assert shared.preview_of(get("invoice.invoice.rectify"))["fields"] == PREVIEWED


@HUB_DB
def test_the_card_the_person_sees_carries_that_preview_and_takes_no_number(issuer, today):
    original = an_invoice()
    plan = turn(call("invoice.invoice.rectify", {"number": original.number, "reason": REASON}))
    card = plan["confirm"]
    assert (card["operation"], card["confirm_word"]) == ("invoice.invoice.rectify", "CONFIRMAR")
    assert [(field["name"], field["value"]) for field in card["preview"]] == [
        ("invoice_type", name_of("R1", "es")),
        ("next_number", f"RECT-{today.year}-000001"),
        ("base_amount", -10000),
        ("tax_amount", -2100),
        ("total_amount", -12100),
    ]
    # Numbering is never optimistic: reading it takes no number, nor even creates this year's RECT series.
    assert not InvoiceSeries.objects.filter(code="RECT").exists()
    assert not rectifications().exists()


@HUB_DB
def test_typing_the_word_issues_exactly_the_number_the_card_said(issuer, today):
    original = an_invoice()
    rectify = call("invoice.invoice.rectify", {"number": original.number, "reason": REASON})
    drawn = turn(rectify)
    said = {field["name"]: field["value"] for field in drawn["confirm"]["preview"]}
    turn(*drawn["pending"], decision={"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"})
    rect = rectifications().get()
    assert (rect.number, name_of(rect.invoice_type, "es"), rect.base_amount, rect.tax_amount, rect.total_amount) == (
        said["next_number"],
        said["invoice_type"],
        said["base_amount"],
        said["tax_amount"],
        said["total_amount"],
    )


@HUB_DB
def test_another_rectification_issued_after_the_card_takes_its_number_and_the_yes_shows_the_next_first(issuer, today):
    """The card says the next number, not one kept for it (INVOICE-F08, «Si falla»): another rectification issued
    before the yes takes it, and the yes issues nothing — the card comes again with the next number — until it is
    answered: a yes is for what its card showed."""
    original, other = an_invoice(), an_invoice()
    rectify = call("invoice.invoice.rectify", {"number": original.number, "reason": REASON})
    drawn = turn(rectify)
    said = {field["name"]: field["value"] for field in drawn["confirm"]["preview"]}["next_number"]
    first = run("invoice.invoice.rectify", {"number": other.number, "reason": "otro"}).invoice
    yes = {"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"}

    again = turn(*drawn["pending"], decision=yes)

    assert again["executed"] == [] and not rectifications().filter(rectifies_id=original.id).exists()
    shown = {field["name"]: field["value"] for field in again["confirm"]["preview"]}["next_number"]
    assert (first.number, shown) == (said, f"RECT-{today.year}-000002")
    turn(*again["pending"], decision=yes)
    assert rectifications().get(rectifies_id=original.id).number == shown


@HUB_DB
def test_asked_straight_to_rectify_what_cannot_be_the_card_does_not_come_and_says_why(issuer):
    """Without reading the preview first, a rectifying invoice asked to be rectified: the card's preview cannot be read,
    so no card (nothing is confirmed blind) and the model hears why, in the person's language."""
    original = an_invoice()
    rect = run("invoice.invoice.rectify", {"number": original.number, "reason": "x"}).invoice
    with translation.override("es"):
        plan = turn(call("invoice.invoice.rectify", {"number": rect.number, "reason": REASON}))
        why = str(queries.rectifying.CANNOT_RECTIFY_RECTIFICATION)
    assert (plan["confirm"], plan["pending"], plan["executed"]) == (None, [], [])
    error = json.loads(plan["append"][0]["content"])["error"]
    assert (error["code"], error["message"]) == ("invoice.cannot_rectify_rectification", why)
    assert rectifications().count() == 1


# ── The kind of a rectification, by its name ───────────────────────────────────────────────────────────────────────
# The card never says «Tipo de rectificativa: R4», neither in what it sends (``rectification_type``, which no field of
# the models is called) nor in what it will do (the preview's ``invoice_type``, an open text). Both say the name the
# models give that kind; the write, the model and the fiscal record keep the code.

RECTIFICATION_KINDS = ("R1", "R2", "R3", "R4")


@pytest.mark.parametrize(
    ("language", "named"),
    [("es", "Rectificativa: resto de causas (R4)"), ("en", "Rectifying invoice: other causes (R4)")],
)
def test_the_card_says_the_kind_it_sends_by_its_name(language, named):
    arguments = {"number": "FACT-2026-000001", "rectification_type": "R4"}
    assert values(assistant.cards.card(get("invoice.invoice.rectify"), arguments, language))["rectification_type"] == named


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("code", RECTIFICATION_KINDS)
def test_every_kind_a_rectification_takes_has_its_name_on_the_card(code, language):
    arguments = {"number": "FACT-2026-000001", "rectification_type": code}
    said_it = values(assistant.cards.card(get("invoice.invoice.rectify"), arguments, language))["rectification_type"]
    assert said_it == name_of(code, language) != code


def test_the_kinds_the_card_names_are_those_its_write_takes():
    """Positive control of the two above: a kind the write comes to take would need its name here."""
    schema = get("invoice.invoice.rectify").input.model_json_schema()
    prop = shared.resolved(schema["properties"]["rectification_type"], schema.get("$defs", {}))
    assert tuple(prop["enum"]) == RECTIFICATION_KINDS


def previewed_kind(number: str, language: str, **more) -> dict:
    failure, preview = assistant.cards.preview(
        ctx_for(language=language), get("invoice.invoice.rectify"), {"number": number, "reason": REASON, **more}
    )
    assert failure is None
    return next(field for field in preview if field["name"] == "invoice_type")


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_what_the_card_says_it_will_do_names_the_kind_too(issuer, language):
    original = an_invoice()
    kind = previewed_kind(original.number, language, rectification_type="R4")
    assert (kind["kind"], kind["value"]) == ("text", name_of("R4", language))


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_ticket_is_previewed_by_the_name_of_its_own_kind(issuer, language):
    """A ticket is always R5, whatever was asked: the preview's closed list takes the kind no rectification asks for."""
    line = {"description": "Café", "quantity": "1", "unit_price": 150, "tax_rate": "10"}
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": [line]})
    kind = previewed_kind(ticket.number, language, rectification_type="R4")
    assert kind["value"] == name_of("R5", language)


@HUB_DB
def test_the_model_reads_the_type_by_its_name_and_the_write_keeps_the_code(issuer):
    """The read tells the model the type as the screens name it, and the record is issued with its code."""
    original = an_invoice()
    arguments = {"number": original.number, "reason": REASON, "rectification_type": "R4"}
    told = json.loads(turn(call("invoice.invoice.rectification_preview", arguments))["append"][0]["content"])
    assert told["invoice_type"] == on_screen("R4") != "R4"
    plan = answered(
        call("invoice.invoice.rectify", arguments), decision={"call_id": "c1", "accepted": True, "typed": "CONFIRMAR"}, turn_of=turn
    )
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("ok", "")]
    assert rectifications().get().invoice_type == "R4"


# ── The record a write names by its id, by its name ───────────────────────────────────────────────────────────────────
# The card leaves out an id its schema does not mark, so «marca como pagada esa factura», «emite la factura de esa
# venta» or «rectifica esa devolución» would say no invoice, no sale and no refund. Each record is named as the
# Facturas screens show it: an invoice and a sale by their numbers, a refund by its sale and what it gave back, a series
# by its code, its year and its name, and the customer by the name on their card. Read as whoever asks, in the hub they
# ask in: never by the id, and left out when nobody, or somebody who may not see them, is behind the request. The product
# of a manual line is Inventory's, which Invoicing does not require: it is left out, and the line's description says it.

#: Every record a write of invoice names by its id: the data that name one, by write.
NAMED = {
    "invoice.invoice.create": ("customer_id", "series_id", "template_id"),
    "invoice.invoice.create_from_sale": ("sale_id",),
    "invoice.invoice.mark_paid": ("invoice_id",),
    "invoice.invoice.print": ("invoice_id",),
    "invoice.invoice.rectify": ("invoice_id",),
    "invoice.invoice.rectify_from_refund": ("refund_id",),
    "invoice.invoice.rectify_from_void": ("sale_id",),
    "invoice.email.send": ("invoice_id",),
    "invoice.invoice.substitute": ("customer_id", "invoice_id"),
    "invoice.series.update": ("series_id",),
    "invoice.quote.create": ("customer_id", "template_id"),
    "invoice.quote.update": ("customer_id", "quote_id", "template_id"),
    "invoice.quote.accept": ("quote_id",),
    "invoice.quote.reject": ("quote_id",),
    "invoice.quote.mark_sent": ("quote_id",),
    "invoice.quote.convert": ("customer_id", "quote_id", "series_id"),
    "invoice.quote_email.send": ("quote_id",),
    "invoice.template.update": ("template_id",),
    "invoice.template.delete": ("template_id",),
    "invoice.template.logo_remove": ("template_id",),
    "invoice.template.logo_set": ("template_id",),
}
#: The records a write of invoice names through another app: a customer card, which only Customers names (a sale and a
#: refund are named by invoicing's own reads, as its screens name an invoice's source).
OF_OTHER_APPS = ("customer_id",)
#: What each write sends besides its records, as the model would.
BESIDES = {"invoice.invoice.rectify": {"reason": REASON}}
#: The roles a business gives that run invoice's writes: each runs those its permissions let it.
ROLES = ("hub_employee", "hub_manager", "hub_admin", "hub_owner")


def references(op) -> set[str]:
    """The data of ``op``'s input its schema declares an id of (``format: uuid``)."""
    schema = op.input.model_json_schema()
    props = schema.get("properties", {})
    return {name for name, prop in props.items() if shared.resolved(prop, schema.get("$defs", {})).get("format") == "uuid"}


def values(card: dict) -> dict:
    return {field["name"]: field["value"] for field in card["fields"]}


def no_id(card: dict) -> bool:
    return not AN_ID.search(json.dumps(card, ensure_ascii=False))


def in_hub(hub, role: str = "hub_admin", language: str = "es") -> OperationContext:
    return ctx_for(role, scope=Scope("host", hub.slug), language=language)


def a_business(scope: Scope) -> dict:
    """What the Facturas screens of a salon show: its issuer, the customer card «Talleres Pérez SL», a sale of the
    shampoo charged by card with 5,00 € of it given back, the manual invoice of that customer, this year's first of
    the series FACT, and a quote for them. Made with each app's own operations."""
    from apps.sale.models.sales import Sale

    admin, system = ctx_for(scope=scope), system_context(scope)
    run("invoice.issuer.update", ISSUER, admin)
    customer = run(
        "customer.customer.create", {"name": "Talleres Pérez SL", "tax_id": "B12345674", "address": "Calle Luna 3"}, system
    )
    run("inventory.product.create", {"name": "Champú", "sku": "CH-1", "price": 1210, "tax_category_key": "product.generic"}, system)
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "inv-card-0001", "lines": [{"product": "CH-1"}], "payments": [{"method": "card"}]},
        admin,
    )
    payment = Sale.objects.get(pk=sale.id).payments.get()
    refund = run(
        "sale.sale.refund",
        {"sale_id": str(sale.id), "reason": "Roto", "allocations": [{"payment_id": str(payment.id), "amount": 500}]},
        admin,
    )
    line = {"description": "Corte", "quantity": "1", "unit_price": 10000, "tax_rate": "21"}
    invoice = run("invoice.invoice.create", {"customer_id": str(customer.id), "lines": [line]}, admin)
    series = InvoiceSeries.objects.get(code="FACT", year=timezone.localdate().year)
    quote = run("invoice.quote.create", {"customer_id": str(customer.id), "lines": [line]}, admin)
    template = run("invoice.template.create", {"name": "Reformas"}, admin)
    ids = {"customer_id": customer.id, "series_id": series.id, "sale_id": sale.id, "refund_id": refund.refund_id}
    return {
        "ids": {**ids, "invoice_id": invoice.id, "quote_id": quote.id, "template_id": template.id},
        "sale": sale.number,
        "invoice": invoice.number,
        "quote": quote.number,
    }


def said(business: dict, language: str = "es") -> dict:
    """How the card names each record of ``a_business``, as the Facturas screens show it."""
    year = timezone.localdate().year
    return {
        "customer_id": "Talleres Pérez SL",
        "series_id": f"FACT · {year} · {'Facturas' if language == 'es' else 'Invoices'}",
        "sale_id": business["sale"],
        "refund_id": f"{business['sale']} · {'5,00\u00a0€' if language == 'es' else '€5.00'}",  # money as every screen writes it (CLDR)
        "invoice_id": business["invoice"],
        "quote_id": business["quote"],
        "template_id": "Reformas",
    }


def cards(business: dict, ctx: OperationContext | None, language: str = "es") -> dict:
    """The card of each write of ``NAMED`` naming every record it names by its id, as ``ctx``'s person would confirm it."""
    return {
        write: assistant.cards.card(
            get(write), {**{datum: str(business["ids"][datum]) for datum in data}, **BESIDES.get(write, {})}, language, ctx
        )
        for write, data in NAMED.items()
    }


def named_as_the_screens(business: dict, language: str = "es") -> dict:
    names = said(business, language)
    return {write: {**{datum: names[datum] for datum in data}, **BESIDES.get(write, {})} for write, data in NAMED.items()}


def left_out() -> dict:
    return {write: BESIDES.get(write, {}) for write in NAMED}


def test_every_record_a_write_of_invoice_names_by_its_id_is_listed_here():
    """Positive control of the tests below: a new reference of a write of invoice comes in here, with its name."""
    assert {op.name: references(op) for op in invoice_writes() if references(op)} == {
        write: set(data) for write, data in NAMED.items()
    }


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_write_of_invoice_names_each_record_as_the_invoices_screens_do(language, hub_a):
    """«Marca como pagada esa factura», «emite la factura de esa venta», «rectifica esa devolución»: the card says which
    invoice, sale, refund, series, quote or customer as the Facturas screens show them, in the person's language, never by its
    id."""
    with use_hub(hub_a):
        business = a_business(Scope("host", hub_a.slug))
        shown = cards(business, in_hub(hub_a, language=language), language)
    assert {write: values(card) for write, card in shown.items()} == named_as_the_screens(business, language)
    assert [write for write, card in shown.items() if not no_id(card)] == []


@HUB_DB
@pytest.mark.parametrize(
    ("language", "titles"),
    [
        (
            "es",
            {
                "customer_id": "Cliente",
                "series_id": "Serie",
                "invoice_id": "Factura",
                "quote_id": "Presupuesto",
                "sale_id": "Venta",
                "template_id": "Modelo",
            },
        ),
        (
            "en",
            {
                "customer_id": "Customer",
                "series_id": "Series",
                "invoice_id": "Invoice",
                "quote_id": "Quote",
                "sale_id": "Sale",
                "template_id": "Document template",
            },
        ),
    ],
)
def test_each_record_is_titled_as_the_invoice_titles_it(language, titles, hub_a):
    """«Factura: FACT-2026-000001», «Venta: 20261031-0001», «Devolución de venta: …»: each record by the name its screens
    give it, never by its field («Invoice Id», «Refund Id»)."""
    screens = SCREENS if language == "es" else SCREENS_EN
    titles = {**titles, "refund_id": screens["sources"]["refund"]}
    with use_hub(hub_a):
        shown = cards(a_business(Scope("host", hub_a.slug)), in_hub(hub_a, language=language), language)
    assert {
        write: {field["name"]: field["label"] for field in card["fields"] if field["name"] in NAMED[write]}
        for write, card in shown.items()
    } == {write: {datum: titles[datum] for datum in data} for write, data in NAMED.items()}


@HUB_DB
def test_nobody_behind_the_request_reads_no_record_of_invoice(hub_a):
    """An automation's card (no person at hand) names no record: nothing is read for anybody."""
    with use_hub(hub_a):
        shown = cards(a_business(Scope("host", hub_a.slug)), None)
    assert {write: values(card) for write, card in shown.items()} == left_out()
    assert all(no_id(card) for card in shown.values())


@HUB_DB
def test_who_may_not_see_them_reads_on_the_card_only_what_their_own_writes_act_on(hub_a):
    """Whoever may issue, rectify and keep the series but see neither invoices, nor sales, nor customers (a key that only
    writes, say) is told the records the writes it may run act on, as invoicing names them and as whoever may change a
    record sees it; never a customer, nor anything on the card of a write it may not run, nor an id."""
    writes_only = frozenset({"invoice.add_invoice", "invoice.rectify_invoice", "invoice.manage_series"})
    with use_hub(hub_a):
        business = a_business(Scope("host", hub_a.slug))
        shown = cards(business, OperationContext(scope=Scope("host", hub_a.slug), actor="key", permissions=writes_only, language="es"))
    names = said(business)
    theirs = {write for write in NAMED if get(write).permission in writes_only}
    expected = {
        write: {**{datum: names[datum] for datum in data if write in theirs and datum not in OF_OTHER_APPS}, **BESIDES.get(write, {})}
        for write, data in NAMED.items()
    }
    assert {write: values(card) for write, card in shown.items()} == expected
    assert all(no_id(card) for card in shown.values())


@HUB_DB
def test_a_record_that_is_not_there_is_left_out_never_by_its_id(hub_a):
    named = ("customer_id", "series_id", "sale_id", "refund_id", "invoice_id", "quote_id", "template_id")
    gone = {"ids": {datum: uuid.uuid7() for datum in named}}
    with use_hub(hub_a):
        shown = cards(gone, in_hub(hub_a))
    assert {write: values(card) for write, card in shown.items()} == left_out()
    assert all(no_id(card) for card in shown.values())


@HUB_DB
def test_a_record_of_hub_b_is_never_named_on_a_card_of_hub_a(hub_a, hub_b):
    """The read runs in the hub the person asks in: hub B's invoice, sale, refund, series or customer is nobody in hub A."""
    with use_hub(hub_b):
        theirs = a_business(Scope("host", hub_b.slug))
        named_in_b = cards(theirs, in_hub(hub_b))
    with use_hub(hub_a):
        shown = cards(theirs, in_hub(hub_a))
    assert {write: values(card) for write, card in shown.items()} == left_out()
    assert all(no_id(card) for card in shown.values())
    # Positive control: in hub B the same cards name them.
    assert {write: values(card) for write, card in named_in_b.items()} == named_as_the_screens(theirs)


@HUB_DB
def test_the_product_of_a_manual_line_is_said_by_its_name_never_by_its_id(hub_a):
    """Inventory is no requirement of Invoicing: the card names the product of a manual line as Inventory names it to
    whoever writes (``invoice.record.get``), beside the description that says what is invoiced."""
    line = {"description": "Champú", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}
    with use_hub(hub_a):
        shampoo = run(
            "inventory.product.create",
            {"name": "Champú", "sku": "CH-1", "price": 1210, "tax_category_key": "product.generic"},
            system_context(Scope("host", hub_a.slug)),
        )
        card = assistant.cards.card(get("invoice.invoice.create"), {"lines": [{**line, "product_id": str(shampoo.id)}]}, "es", in_hub(hub_a))
    assert [{key: value for key, value in row.items() if key != "unit_price"} for row in values(card)["lines"]] == [
        # Named one by one, the line says its rate as a percentage.
        {"description": "Champú", "quantity": "1", "tax_rate": "21\u00a0%", "product_id": "Champú"}
    ]
    assert no_id(card)


@pytest.mark.parametrize("write", ["invoice.invoice.create", "invoice.invoice.create_from_sale", "invoice.invoice.substitute"])
@pytest.mark.parametrize("language", ["es", "en"])
def test_the_kind_of_a_foreign_recipient_s_document_is_said_as_the_recipient_form_says_it(write, language):
    """«Hazle la factura con su pasaporte»: the kind of document of a foreign recipient by the words the recipient form
    gives it («Pasaporte», «NIF-IVA de la UE»), never its AEAT code («03»)."""
    screens = SCREENS if language == "es" else SCREENS_EN
    kinds = screens["recipient"]["idTypes"]
    assert set(kinds) == {"02", "03", "04", "05", "06", "07"}  # positive control: every kind the form offers
    assert {
        code: values(assistant.cards.card(get(write), {"customer_id_type": code}, language))["customer_id_type"]
        for code in kinds
    } == kinds


def test_whoever_may_run_a_write_reads_the_record_its_card_names():
    """The read runs as the person: a role that may run a write and not read what its card names would get a card with
    nothing to recognise, just in the common case. Every role a business gives, every write that names a record."""
    unread: list[tuple[str, str, str]] = []
    checked = 0
    for role in ROLES:
        mine = ctx_for(role)
        for name, data in NAMED.items():
            op = get(name)
            if not mine.has(op.permission):
                continue
            schema = op.input.model_json_schema()
            for datum in data:
                checked += 1
                marked = shared.refers_of(shared.resolved(schema["properties"][datum], schema.get("$defs", {})))
                if marked is None or not mine.has(registry[marked["read"]].permission):
                    unread.append((role, name, datum))
    # Positive control: the employee issues, prints, emails and marks as paid (9 records) and makes, changes, answers,
    # marks sent, emails and invoices quotes (12); the manager, the admin and the owner run every one of the 29, the
    # templates' too.
    assert checked == 21 + 29 * 3
    assert unread == []


# ── A series asked for with a code of another shape (INVOICE-F12) ───────────────────────────────────────────────────


@HUB_DB
def test_a_series_with_a_code_of_another_shape_gets_no_card_and_the_model_hears_what_a_code_takes():
    """The code is checked before the card, as the screen checks it: no card for data the operation refuses, and the
    model hears, in the person's language, what a code takes (letters, digits, hyphens and underscores), never
    pydantic's pattern."""
    wrong = {"code": "E2E-?", "name": "Online", "invoice_type": "F1", "year": 2026}
    with translation.override("es"):
        plan = turn(call("invoice.series.create", wrong))
        why = str(schemas.series.SERIES_CODE_INVALID)
    assert (plan["confirm"], plan["executed"]) == (None, [])
    error = json.loads(plan["append"][0]["content"])["error"]
    assert (error["code"], set(error["fields"])) == ("invalid_payload", {"code"})
    assert error["fields"]["code"].endswith(why)
    assert why.startswith("Usa solo letras sin tilde")
    assert not InvoiceSeries.objects.filter(code="E2E-?").exists()
