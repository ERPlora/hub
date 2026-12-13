"""The assistant's card for a write of sale (base's half is hub#258): in Spanish, every datum it sends by the name the
Sales screens give it, never by the title pydantic makes up from the field («Allocations», «Line Id», «Combo Lines»).
The card is base's (``base.assistant.cards.card``); the names are sale's: the titles of its schemas and the ``verbose_name``
of its models, with their Spanish in its catalog."""

import json
import re
from pathlib import Path

import pytest
from django.apps import apps
from live.context import system_context
from live.operations import get, registry

from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run
from base import assistant
from base.tests.test_assistant import technical_names
from base.tests.test_services_assistant import asked, call

FRONTEND = Path(apps.get_app_config("sale").path) / "frontend/locale"
SCREENS = json.loads((FRONTEND / "es.json").read_text())["sale"]
SCREENS_EN = json.loads((FRONTEND / "en.json").read_text())["sale"]


def labels(card: dict) -> list[str]:
    return [field["label"] for field in card["fields"]]


def sale_writes() -> list:
    return [op for op in registry.values() if op.app_label == "sale" and op.kind == "command" and assistant.tools.is_tool(op)]


def test_no_datum_of_a_write_of_sale_reaches_a_spanish_card_by_its_technical_name():
    """Every write of sale the assistant may ask for, with all its data: each datum by a name of its own in Spanish,
    never the one pydantic makes up."""
    writes = sale_writes()
    assert len(writes) > 30  # positive control: the registry has sale's writes
    assert technical_names(writes) == {}


def test_the_card_names_a_refunds_money_as_the_refund_screen_does():
    refund = get("sale.sale.refund")
    arguments = {"allocations": [{"payment_id": "x", "amount": 500}]}
    assert labels(assistant.cards.card(refund, arguments, "es")) == [SCREENS["refund"]["amount"]]
    assert labels(assistant.cards.card(refund, arguments, "en")) == [SCREENS_EN["refund"]["amount"]]


def test_the_card_names_the_lines_a_check_starts_with_by_their_kind():
    arguments = {"open_lines": [], "service_lines": [], "combo_lines": []}
    open_check = get("sale.order.open")
    assert labels(assistant.cards.card(open_check, arguments, "es")) == [
        "Líneas de precio libre",
        SCREENS["pos"]["services"],
        "Menús",
    ]
    assert labels(assistant.cards.card(open_check, arguments, "en")) == ["Open-price lines", SCREENS_EN["pos"]["services"], "Menus"]


@HUB_DB
@pytest.mark.parametrize(("language", "expected"), [("es", ["Línea", "Bono"]), ("en", ["Line", "Voucher"])])
def test_the_card_names_a_line_of_the_check_and_the_voucher_that_pays_it(product, customer, language, expected):
    """With real records: a record the card cannot name is left out (BASE-F97), so an id that is none has no label."""
    scissors = product("Scissors", "SCI", 1210, "product.generic")
    order = run("sale.order.open", {"lines": [{"product_id": str(scissors.id)}]})
    cut = run(
        "service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"}, system_context(A)
    )
    package = run(
        "service.package.create",
        {"name": "Five cuts", "max_uses": 5, "validity_days": None, "items": [{"service_id": str(cut.id)}]},
        system_context(A),
    )
    grant = run(
        "service.grant.create",
        {"package_id": str(package.id), "customer_id": str(customer("Lucía Pérez").id), "amount": 10000},
        system_context(A),
    )
    arguments = {"line_id": str(order.lines[0].id), "grant_id": str(grant.id)}
    assert labels(assistant.cards.card(get("sale.order.apply_voucher"), arguments, language, ctx_for(language=language))) == expected


def test_the_card_names_what_goes_to_the_kitchen_as_the_kitchen_reads_it():
    """Dine in, takeaway or delivery; the rush the till marks; who serves the check («Atiende»)."""
    arguments = {"channel": "takeaway", "priority": "rush", "waiter": "Ana"}
    fire = get("sale.order.fire")
    assert labels(assistant.cards.card(fire, arguments, "es")) == ["Tipo de pedido", "Prioridad", "Atendido por"]
    assert labels(assistant.cards.card(fire, arguments, "en")) == ["Order type", "Priority", "Served by"]


@HUB_DB
def test_the_card_names_the_two_checks_of_a_merge_and_the_lines_of_a_split(product):
    scissors = product("Scissors", "SCI", 1210, "product.generic")
    first, second = (run("sale.order.open", {"lines": [{"product_id": str(scissors.id)}]}) for _ in range(2))
    arguments = {"from_order_id": str(first.id), "to_order_id": str(second.id)}
    merge = assistant.cards.card(get("sale.order.merge"), arguments, "es", ctx_for(language="es"))
    assert labels(merge) == ["Cuenta de origen", "Cuenta de destino"]
    assert labels(assistant.cards.card(get("sale.order.split"), {"line_ids": []}, "es")) == ["Líneas a mover"]
    assert labels(assistant.cards.card(get("sale.sale.complete"), {"line_ids": []}, "es")) == ["Líneas a cobrar"]


def test_the_card_names_a_quick_note_and_a_reprint():
    note = assistant.cards.card(get("sale.quick_note.delete"), {"quick_note": "Sin sal"}, "es")
    assert labels(note) == [SCREENS["quickNotes"]["entity"]["one"].capitalize()]
    reprint = assistant.cards.card(get("sale.sale.print"), {"duplicate": True}, "es")
    assert labels(reprint) == ["Imprimir como duplicado"]


def test_no_label_of_a_write_of_sale_names_the_internal_unit_of_its_money():
    """Money reaches the card painted in the business's currency («12,50 zł», «1.250 ¥»), whose minor unit is not
    always the cent: no datum of a write of sale is named with the unit the server stores it in («Descuento
    (céntimos)» beside «12,50 €»), in Spanish or in English."""
    writes = sale_writes()
    assert len(writes) > 30  # positive control: the registry has sale's writes
    unit = re.compile(r"cents|céntimos|centavos", re.IGNORECASE)
    named_by_unit: dict[str, list[tuple[str, str]]] = {}
    for op in writes:
        props = op.input.model_json_schema().get("properties", {})
        for language in ("es", "en"):
            for field in assistant.cards.card(op, dict.fromkeys(props, "x"), language)["fields"]:
                if unit.search(field["label"]):
                    named_by_unit.setdefault(op.name, []).append((language, field["label"]))
    assert named_by_unit == {}


def test_every_write_of_sale_names_the_tickets_fixed_discount_alike_apart_from_its_percentage_and_as_money():
    """SALE-F14: the ticket's discount is a percentage or a fixed amount («importe fijo») in the business's currency,
    on an open check and on a counter sale alike: every write of sale that asks for it paints the amount as money and
    names it so, never «Descuento (céntimos)», never «Descuentos» (the sale's total of every discount given) and never
    as the percentage («Descuento (%)») beside it."""
    asking = [op for op in sale_writes() if "discount_amount" in op.input.model_json_schema().get("properties", {})]
    names = {op.name for op in asking}
    # positive control: an open check's discount and a counter sale's, each with its over-the-limit twin
    assert names >= {
        "sale.order.set_discount",
        "sale.order.set_discount_over_limit",
        "sale.sale.complete",
        "sale.sale.complete_over_limit",
    }
    for op in asking:
        for language, percent, amount in (
            ("es", "Descuento (%)", "Descuento de importe fijo"),
            ("en", "Discount (%)", "Fixed-amount discount"),
        ):
            card = assistant.cards.card(op, {"discount_percent": "10", "discount_amount": 1250}, language)
            fields = {field["name"]: field for field in card["fields"]}
            assert (op.name, language, fields["discount_percent"]["label"]) == (op.name, language, percent)
            assert (op.name, language, fields["discount_amount"]["label"], fields["discount_amount"]["kind"], fields["discount_amount"]["value"]) == (
                op.name,
                language,
                amount,
                "money",
                1250,
            )


@HUB_DB
def test_the_card_of_the_receipts_footer_reaches_the_person_as_a_card_of_settings():
    """Asked to put «¡Gracias por su visita!» on the receipt's footer, the card said «Cambiar en Ventas / TPV: ¡Gracias
    por su visita!»: the turn hands the person's screen a card of settings, which names its first datum too."""
    footer = call("sale.settings.update", {"receipt_footer": "¡Gracias por su visita!"})
    data = {"messages": [{"role": "user", "content": "pon en el pie del tique ¡Gracias por su visita!"}, asked(footer)]}
    card = run("base.assistant.turn", {**data, "pending": [footer]}, ctx_for(language="es")).model_dump(mode="json")["confirm"]
    assert (card["operation"], card["settings"]) == ("sale.settings.update", True)
    assert [(field["label"], field["value"]) for field in card["fields"]] == [("Pie del recibo", "¡Gracias por su visita!")]
