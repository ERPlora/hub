"""The search of operations by what a person asks: with the catalogue of this code, what it finds for real requests."""

import pytest
import snowballstemmer

from base import operations_search, operations_search_index, operations_told
from base.operations_search import CONTRACTS, FOUND, TASKS, stems
from base.operations_told import MAX_CHARS, Catalog

#: What a person asks, the words a model wrote for the tool from it, in English and in Spanish, and the operations of
#: which any does it.
REQUESTS = [
    (
        "apunta a Marta mañana a las 10 para un corte",
        "book appointment schedule reservation haircut cut",
        "reservar cita agendar turno corte pelo",
        "appointment.appointment.create",
    ),
    (
        "una caja de hamburguesas como la última vez",
        "repeat reorder last previous order box hamburger burger product",
        "repetir pedido reordenar anterior última caja hamburguesa producto",
        "sales_order.order.create sales_order.order.usual",
    ),
    (
        "cuánto vendí ayer",
        "sales total revenue report daily summary",
        "ventas total ingresos informe resumen diario",
        "sale.sale.last_7_days sale.sale.list sale.sale.stats",
    ),
    (
        "cancela la cita de Laura del viernes",
        "cancel appointment booking reservation",
        "cancelar cita reserva turno",
        "appointment.appointment.cancel",
    ),
    (
        "¿queda cerveza?",
        "stock inventory quantity remaining product beer",
        "stock inventario existencias cantidad restante producto cerveza",
        "inventory.product.list inventory.stock.get_summary",
    ),
    (
        "han llegado 24 botellas de vino",
        "receive goods delivery purchase order stock entry wine bottle",
        "recibir mercancía entrega albarán pedido compra entrada stock botella vino",
        "inventory.stock.receive",
    ),
    (
        "ponle un 10 % de descuento a la mesa 4",
        "apply discount percentage order table bill",
        "aplicar descuento porcentaje pedido mesa cuenta",
        "sale.order.set_discount",
    ),
    (
        "resérvame una mesa para 6 el sábado a las 9",
        "reserve book table reservation seating",
        "reservar mesa reserva sala",
        "reservation.reservation.create",
    ),
    (
        "quién trabaja hoy",
        "staff schedule shift employee working today roster",
        "personal turnos empleados horario trabajando hoy",
        "attendance.presence.list staff.availability.for_member staff.schedule.list",
    ),
    (
        "cierra la caja",
        "close cash register till end of day shift",
        "cerrar caja cierre de caja arqueo turno",
        "cash_register.session.close",
    ),
    (
        "hazle una factura a la señora Ruiz",
        "create invoice bill customer receipt",
        "crear factura emitir cliente recibo",
        "invoice.invoice.create invoice.invoice.create_from_sale",
    ),
    (
        "da de alta a un cliente nuevo",
        "create add new customer client register",
        "crear añadir nuevo cliente alta registrar",
        "customer.customer.create",
    ),
    (
        "pon las vacaciones de Ana en agosto",
        "employee vacation leave absence schedule calendar",
        "empleado vacaciones ausencia calendario",
        "staff.time_off.create",
    ),
    (
        "el lunes es festivo, no abrimos",
        "closing day holiday closed schedule business hours calendar",
        "festivo cerrado día cierre horario calendario",
        "schedule.override.create schedule.special_day.create",
    ),
    (
        "sube el precio del café a 1,50",
        "change update product price coffee",
        "cambiar actualizar precio producto café",
        "inventory.product.update",
    ),
    (
        "¿cuántas sesiones le quedan a Carmen de su bono?",
        "customer package pass remaining sessions credits balance",
        "bono sesiones restantes saldo paquete cliente",
        "service.grant.get service.grant.list",
    ),
    (
        "apunta un gasto de 50 euros de la luz",
        "add expense record cost bill utility electricity",
        "registrar gasto coste factura luz",
        "expense.expense.upload",
    ),
    (
        "devuélvele el dinero de la última venta",
        "refund return money sale reverse",
        "devolver reembolsar dinero venta devolución",
        "sale.sale.refund",
    ),
    (
        "recuérdame llamar al proveedor el jueves",
        "reminder task alert call supplier",
        "recordatorio tarea alarma llamar proveedor",
        "task.task.create",
    ),
    (
        "contesta al último WhatsApp de Pedro",
        "WhatsApp message reply chat conversation send",
        "WhatsApp mensaje responder chat conversación enviar",
        "whatsapp_inbox.message.send",
    ),
]


@pytest.fixture(scope="module")
def catalog():
    return operations_told.current()


def find(catalog: Catalog, english: str, spanish: str, usable) -> dict:
    return operations_search.find(catalog, operations_search_index.current(), english, spanish, usable)


def anything(name: str) -> bool:
    return True


def names(told: dict) -> list[str]:
    """The operations told, best first: those with their contract and then the ones to choose from."""
    return [*told["operations"], *(line.split(" — ")[0].removesuffix("!") for line in told["choose_from"])]


@pytest.mark.parametrize(("request_", "english", "spanish", "expected"), REQUESTS, ids=[request[0] for request in REQUESTS])
def test_what_does_it_is_among_what_it_tells(catalog, request_, english, spanish, expected):
    assert set(names(find(catalog, english, spanish, anything))) & set(expected.split())


def test_most_requests_get_the_contract_of_what_does_them_at_once(catalog):
    at_once = [
        request for request, english, spanish, expected in REQUESTS
        if set(find(catalog, english, spanish, anything)["operations"]) & set(expected.split())
    ]
    assert len(at_once) >= 15


def test_it_tells_the_contracts_of_the_best_the_others_by_what_they_are_for_and_their_tasks(catalog):
    told = find(catalog, "refund return money sale", "devolver reembolsar dinero venta", anything)
    assert list(told) == ["operations", "choose_from", "tasks"]
    assert len(told["operations"]) == CONTRACTS
    assert told["operations"]["sale.sale.refund"] == catalog.describe("sale", ["sale.sale.refund"])["operations"]["sale.sale.refund"]
    assert len(names(told)) == len(set(names(told))) == FOUND
    assert any(line.startswith("sale.sale.") and " — " in line for line in told["choose_from"])
    assert 0 < len(told["tasks"]) <= TASKS
    assert any(task.startswith("SALE-F") and "sale.sale.refund" in task for task in told["tasks"])


def test_it_offers_only_what_may_be_used(catalog):
    words = ("refund return money sale", "devolver reembolsar dinero venta")
    told = find(catalog, *words, lambda name: name.startswith("invoice."))
    assert names(told)
    assert all(name.startswith("invoice.") for name in names(told))
    called = [name for task in told["tasks"] for name in task.split(": ")[-1].split(", ")]
    assert called
    assert all(name.startswith("invoice.") for name in called)
    assert find(catalog, *words, lambda name: False) == {"operations": {}, "tasks": [], "choose_from": []}


def test_words_no_manual_says_find_nothing(catalog):
    assert find(catalog, "xylograph", "xilografo", anything) == {"operations": {}, "tasks": [], "choose_from": []}
    assert find(catalog, "", "¿?", anything) == {"operations": {}, "tasks": [], "choose_from": []}


def test_the_words_of_one_language_are_enough(catalog):
    assert "sale.sale.refund" in names(find(catalog, "refund a sale", "", anything))
    assert "sale.sale.refund" in names(find(catalog, "", "devolver una venta", anything))


def test_the_contracts_fit_in_what_is_told_at_once_and_one_that_does_not_is_to_choose_from(catalog, monkeypatch):
    words = ("refund return money sale", "devolver reembolsar dinero venta", anything)
    whole = find(catalog, *words)
    assert sum(len(contract) for contract in map(str, whole["operations"].values())) <= MAX_CHARS
    first, *_ = whole["operations"]
    monkeypatch.setattr("base.operations_told.MAX_CHARS", len(catalog._texts[first.split(".")[0]][first]))
    short = find(catalog, *words)
    assert list(short["operations"]) == [first]
    assert names(short)[0] == first
    assert set(names(short)) == set(names(whole))


def test_a_word_said_again_is_cut_to_its_stem_only_the_first_time(monkeypatch):
    cut = []
    stemmer = snowballstemmer.stemmer

    class Counted:
        def __init__(self, language: str) -> None:
            self.cutting = stemmer(language)

        def stemWord(self, word: str) -> str:
            cut.append(word)
            return self.cutting.stemWord(word)

        def stemWords(self, words: list[str]) -> list[str]:
            return [self.stemWord(word) for word in words]

    monkeypatch.setattr(snowballstemmer, "stemmer", Counted)
    operations_search._stem.cache_clear()
    assert stems("Refunds refunds, REFUNDS", "english") == ["refund"] * 3
    assert stems("refunds sale", "english") == ["refund", "sale"]
    assert cut == ["refunds", "sale"]


def test_a_word_counts_by_its_stem_with_no_accents_nor_capitals():
    assert stems("Devoluciones, DEVOLUCIÓN", "spanish") == stems("devolución devoluciones", "spanish")
    assert stems("refunds", "english") == ["refund"]


def test_a_contract_too_long_with_its_examples_is_told_without_them(monkeypatch):
    def said(name: str) -> dict:
        datum = {"type": "string", "examples": ["x" * 400]}
        sides = {"input": {"type": "object", "properties": {"name": datum}}, "output": {"type": "object"}}
        return {"name": name, "kind": "query", "permission": None, "description": "Reads.", "route": {}, **sides}

    demo = Catalog([("demo", {name: said(name) for name in ("demo.item.get", "demo.item.list")})])
    monkeypatch.setattr("base.operations_told.MAX_CHARS", 900)
    told = demo.told(["demo.item.get", "demo.item.list"], contracts=2)["operations"]
    assert ["examples" in contract["input"]["properties"]["name"] for contract in told.values()] == [True, False]
