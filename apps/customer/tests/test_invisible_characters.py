"""A card keeps what is pasted from a PDF without the control characters nobody sees, typed or imported."""

from apps.customer.models import Customer
from apps.customer.schemas.cards import CustomerIn, CustomerPatchIn
from apps.customer.schemas.importing import ImportIn
from apps.customer.tests.conftest import HUB_DB, run

pytestmark = HUB_DB

PASTED = {"name": "Talleres Pé\x02rez", "company_name": "Pé\x02rez SL", "address": "Calle\x02 Luna 3", "notes": "Una\x02\nDos"}
CLEAN = {"name": "Talleres Pérez", "company_name": "Pérez SL", "address": "Calle Luna 3", "notes": "Una\nDos"}


def test_a_card_is_written_without_them():
    assert CustomerIn(**PASTED).model_dump(include=set(PASTED)) == CLEAN
    assert CustomerPatchIn(**PASTED, customer_id=None, customer="Ana").model_dump(include=set(PASTED)) == CLEAN


def test_an_imported_card_is_written_without_them():
    run("customer.customer.import", ImportIn(rows=[{**PASTED, "city": "Ma\x02drid", "phone": "600 111\x02 222"}]))
    card = Customer.objects.get()
    assert {field: getattr(card, field) for field in PASTED} == CLEAN
    assert (card.city, card.phone) == ("Madrid", "+34600111222")
