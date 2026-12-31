"""A document VeriFactu cannot seal says why in the reader's words: never the name of a field of the AEAT's schema or
the schema's own English (VERIFACTU-F01)."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.verifactu.tests.conftest import HUB_DB
from apps.verifactu.tests.write_checks import ticket

pytestmark = [HUB_DB, pytest.mark.usefixtures("certificate_key")]

#: What the AEAT's schema calls the parts of a record, never shown to a person.
SCHEMA_NAMES = ("DescripcionOperacion", "Desglose", "CuotaTotal", "ImporteTotal", "ClaveRegimen")


def _refused_in_spanish(at_emission, change) -> Conflict:
    at_emission(lambda row: change(row.tax_breakdown[0]))
    with translation.override("es"), pytest.raises(Conflict) as refused:
        ticket()
    return refused.value


@pytest.mark.parametrize(
    ("change", "why"),
    [
        (lambda entry: {"description": ""}, "no tiene descripción"),
        (lambda entry: {"tax_breakdown": []}, "no tiene desglose de IVA"),
        (lambda entry: {"tax_breakdown": [{**entry, "base": "x"}]}, "su desglose de IVA no se puede leer"),
        (
            lambda entry: {"tax_breakdown": [{**entry, "qualification": "exempt", "exempt_reason": "E1"}]},
            "una línea sin IVA lleva impuesto",
        ),
        (
            lambda entry: {"tax_breakdown": [{**entry, "quota": 500}], "tax_amount": 500, "total_amount": 1500},
            "el IVA de una línea no cuadra con su tipo",
        ),
        (lambda entry: {"tax_amount": 300, "total_amount": 1300}, "sus totales no son la suma de su desglose de IVA"),
    ],
    ids=["description", "breakdown", "unreadable", "untaxed", "quota", "totals"],
)
def test_an_impossible_record_says_why_in_the_readers_words(issuer, at_emission, change, why):
    refused = _refused_in_spanish(at_emission, change)
    assert refused.code == "verifactu.impossible_record"
    assert refused.message.startswith(f"Esta factura no se puede declarar a la AEAT: {why}.")
    assert not [name for name in SCHEMA_NAMES if name in refused.message]


def test_a_record_the_schema_refuses_says_so_without_the_schemas_english(issuer, at_emission, caplog):
    refused = _refused_in_spanish(at_emission, lambda entry: {"tax_breakdown": [{**entry, "regime": "99"}]})
    assert refused.code == "verifactu.invalid_record"
    assert refused.message.startswith("El registro no pasa el esquema de la AEAT.")
    assert not [name for name in SCHEMA_NAMES if name in refused.message]
    assert "ClaveRegimen" in caplog.text
