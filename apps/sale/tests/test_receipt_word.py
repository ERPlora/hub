"""In English the customer's proof of purchase is a «receipt», as the button that chooses it says; a «ticket» is the
kitchen's. In Spanish it is always a «tique»."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.sale.models.sales import Sale
from apps.sale.models.settings import Settings
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def refusal_of(language: str, **data) -> str:
    charge = {"idempotency_key": "receipt-word-0001", "lines": [{"product": "WCP"}], "payments": [{"method": "card"}], **data}
    with translation.override(language), pytest.raises(Conflict) as refusal:
        run("sale.sale.complete", charge)
    return refusal.value.message.replace("\u00a0", " ")


@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("en", "Above €3,000.00 this sale cannot be a receipt: charge it as an invoice with the customer's details."),
        ("es", "Por encima de 3.000,00 € esta venta no puede ser un tique: cóbrala como factura con los datos del cliente."),
    ],
)
def test_a_sale_over_the_limit_is_refused_with_the_word_of_the_button(product, language, said):
    product("Watch plus", "WCP", 300001, "product.generic")
    assert refusal_of(language) == said


@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("en", "An invoice needs the customer's name, tax ID and address. Fill them in or charge it as a receipt."),
        ("es", "Una factura necesita el nombre, el NIF y la dirección del cliente. Rellénalos o cóbrala como tique."),
    ],
)
def test_an_invoice_without_its_customer_is_refused_with_the_word_of_the_button(product, language, said):
    product("Watch", "WCP", 1000, "product.generic")
    assert refusal_of(language, document_type="invoice") == said


@pytest.mark.parametrize(("language", "said"), [("en", ["Receipt", "Invoice"]), ("es", ["Tique", "Factura"])])
def test_the_document_of_a_sale_and_of_the_settings_is_named_as_the_button(language, said):
    with translation.override(language):
        for field in (Sale._meta.get_field("document_type"), Settings._meta.get_field("default_document_type")):
            assert [str(label) for _value, label in field.choices] == said
