"""The reads that find what a write of Sales takes by the words a person said, as that write finds it: a section, a quick
note, the section, the service and the menu of a line, a payment method and the customer of a charge. One record fits: its id and its name;
several: Sales' (or the other app's) refusal that names them; none: the refusal the write gives (hub#3364, BASE-F97)."""

import pytest
from live.context import system_context
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.operations import INTERNAL, registry

from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run

pytestmark = HUB_DB

READS = (
    "sale.department.find",
    "sale.quick_note.find",
    "sale.order_line.department",
    "sale.order_line.service",
    "sale.order_line.menu",
    "sale.payment_method.find",
    "sale.sale.customer",
)


def setup(name: str, data: dict):
    return run(name, data, system_context(A))


def found(read: str, data: dict) -> tuple:
    answer = run(read, data)
    return str(answer.id) if answer.id else None, answer.name


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound, InvalidPayload)) as refusal:
        run(read, data)
    return refusal.value.code


@pytest.mark.parametrize("read", READS)
def test_each_read_is_no_tool_of_the_assistant_nor_a_route(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api) == ("query", INTERNAL, False)


@pytest.fixture
def sections():
    return {name: str(run("sale.department.create", {"name": name, "tax_category_key": "product.generic"}).id)
            for name in ("Bakery", "Bar")}


def test_a_section_is_found_by_its_name_or_its_id(sections):
    assert found("sale.department.find", {"department": "bak"}) == (sections["Bakery"], "Bakery")
    assert found("sale.department.find", {"id": sections["Bar"]}) == (sections["Bar"], "Bar")
    assert refused("sale.department.find", {"department": "ba"}) == "sale.department_ambiguous"
    assert refused("sale.department.find", {"department": "Garden"}) == "sale.department_not_found"


def test_a_quick_note_is_found_by_its_text_or_its_id():
    notes = {text: str(run("sale.quick_note.create", {"text": text}).id) for text in ("No salt", "No ice")}
    assert found("sale.quick_note.find", {"quick_note": "salt"}) == (notes["No salt"], "No salt")
    assert found("sale.quick_note.find", {"id": notes["No ice"]}) == (notes["No ice"], "No ice")
    assert refused("sale.quick_note.find", {"quick_note": "no"}) == "sale.quick_note_ambiguous"
    assert refused("sale.quick_note.find", {"quick_note": "Gluten"}) == "sale.quick_note_not_found"


def test_the_section_of_an_open_price_line_is_found_and_none_said_finds_none(sections):
    """A line at a tax category names no section: nothing to find, and nothing refused."""
    read = "sale.order_line.department"
    assert found(read, {"department": "bak"}) == (sections["Bakery"], "Bakery")
    assert found(read, {"department_id": sections["Bar"]}) == (sections["Bar"], "Bar")
    assert found(read, {}) == (None, "")
    assert refused(read, {"department": "ba"}) == "sale.department_ambiguous"
    with pytest.raises(InvalidPayload) as missing:
        run(read, {"department": "Garden"})
    assert list(missing.value.fields) == ["department"]


def test_the_service_of_a_line_is_found_among_those_offered():
    made = {
        name: str(setup("service.service.create", {"name": name, "price": 2500, "tax_category_key": "service.generic"}).id)
        for name in ("Haircut", "Colour", "Shave")
    }
    setup("service.service.archive", {"service": "Shave"})
    read = "sale.order_line.service"
    assert found(read, {"service": "hair"}) == (made["Haircut"], "Haircut")
    assert found(read, {"service_id": made["Colour"]}) == (made["Colour"], "Colour")
    assert refused(read, {"service": "u"}) == "service.service_ambiguous"
    assert refused(read, {"service": "Massage"}) == "sale.service_not_available"
    assert refused(read, {"service_id": made["Shave"]}) == "sale.service_not_available"


def test_the_menu_of_a_line_is_found_as_menus_finds_it():
    made = {
        menu: str(setup("combo.combo.create", {"name": menu, "price": 1350, "tax_category_key": "restaurant.food"}).id)
        for menu in ("Menu of the day", "Menu for kids")
    }
    read = "sale.order_line.menu"
    assert found(read, {"combo": "of the day"}) == (made["Menu of the day"], "Menu of the day")
    assert found(read, {"combo_id": made["Menu for kids"]}) == (made["Menu for kids"], "Menu for kids")
    assert refused(read, {"combo": "menu"}) == "combo.combo_ambiguous"
    assert refused(read, {"combo": "Brunch"}) == "not_found"


def test_a_payment_method_is_found_by_its_name_or_its_type():
    for name in ("Bizum", "Wire"):
        run("sale.payment_method.create", {"name": name, "type": "transfer"})
    card = next(row for row in run("sale.payment_method.list", {}).rows if row.type == "card")
    read = "sale.payment_method.find"
    assert found(read, {"method": "card"}) == (str(card.id), "Card")
    assert found(read, {"method": "bizum"})[1] == "Bizum"
    assert found(read, {"method_id": str(card.id)}) == (str(card.id), "Card")
    assert refused(read, {"method": "transfer"}) == "sale.payment_method_ambiguous"
    assert refused(read, {"method": "Cheque"}) == "sale.payment_method_not_available"


def test_the_customer_of_a_charge_is_found_by_their_words_and_none_said_finds_none(customer):
    """As Customers finds them; a charge that names nobody (a check keeps its own customer) finds nobody."""
    luis = str(customer("Luis Gómez").id)
    customer("Ana García")
    customer("Ana Pérez")
    read = "sale.sale.customer"
    assert found(read, {"customer": "Luis"}) == (luis, "Luis Gómez")
    assert found(read, {"customer_id": luis}) == (luis, "Luis Gómez")
    assert found(read, {}) == (None, "")
    assert refused(read, {"customer": "Ana"}) == "customer.customer_ambiguous"
    assert refused(read, {"customer": "Marta"}) == "customer.customer_unavailable"


def test_whoever_may_not_take_a_payment_does_not_hear_who_the_words_of_a_charge_name(customer):
    """A charge puts its customer on the sale with no permission of Customers: only whoever may take the payment hears
    who the words name. The accountant sees sales and may not charge; nobody said, nobody found and nothing refused."""
    luis = str(customer("Luis Gómez").id)
    read = "sale.sale.customer"
    accountant = ctx_for("hub_accountant")
    for said in ({"customer": "Luis"}, {"customer_id": luis}):
        with pytest.raises(PermissionDenied) as refusal:
            run(read, said, accountant)
        assert refusal.value.permission == "sale.take_payment"
    assert run(read, {}, accountant).id is None
    assert run(read, {"customer": "Luis"}, ctx_for("hub_employee")).name == "Luis Gómez"
