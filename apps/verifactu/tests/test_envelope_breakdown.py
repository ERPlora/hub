"""The breakdown of an alta: each line's codes, rate and quota, its order, and what the AEAT does not admit."""

import pytest

from apps.verifactu import envelope
from apps.verifactu.tests.envelope_tickets import VAT21, alta_xml, ticket


def test_an_empty_regime_is_the_general_one_and_the_rate_has_two_decimals():
    xml = alta_xml(ticket())
    assert (
        "<sum1:DetalleDesglose><sum1:Impuesto>01</sum1:Impuesto><sum1:ClaveRegimen>01</sum1:ClaveRegimen>"
        "<sum1:CalificacionOperacion>S1</sum1:CalificacionOperacion><sum1:TipoImpositivo>21.00</sum1:TipoImpositivo>"
        "<sum1:BaseImponibleOimporteNoSujeto>10.00</sum1:BaseImponibleOimporteNoSujeto>"
        "<sum1:CuotaRepercutida>2.10</sum1:CuotaRepercutida></sum1:DetalleDesglose>"
    ) in xml


def test_a_zero_surcharge_is_no_surcharge():
    assert "RecargoEquivalencia" not in alta_xml(ticket())


def test_a_surcharge_travels_inside_its_vat_line():
    line = {**VAT21, "surcharge_rate": "5.20", "surcharge_quota": 52}
    xml = alta_xml(ticket(tax_breakdown=[line], tax_amount=262, total_amount=1262))
    assert (
        "<sum1:CuotaRepercutida>2.10</sum1:CuotaRepercutida>"
        "<sum1:TipoRecargoEquivalencia>5.20</sum1:TipoRecargoEquivalencia>"
        "<sum1:CuotaRecargoEquivalencia>0.52</sum1:CuotaRecargoEquivalencia>"
    ) in xml
    assert "<sum1:TipoImpositivo>5.20</sum1:TipoImpositivo>" not in xml


def test_an_exempt_line_has_its_cause_and_no_rate_nor_quota():
    line = {
        **VAT21,
        "qualification": "exempt",
        "exempt_reason": "e1",
        "rate": "0.00",
        "quota": 0,
    }
    xml = alta_xml(ticket(tax_breakdown=[line], tax_amount=0, total_amount=1000))
    assert "<sum1:OperacionExenta>E1</sum1:OperacionExenta>" in xml
    assert (
        "CalificacionOperacion" not in xml
        and "TipoImpositivo" not in xml
        and "CuotaRepercutida" not in xml
    )


def test_an_exempt_line_without_a_cause_is_exempt_for_other_reasons():
    line = {
        **VAT21,
        "qualification": "exempt",
        "exempt_reason": "",
        "rate": "0.00",
        "quota": 0,
    }
    assert "<sum1:OperacionExenta>E6</sum1:OperacionExenta>" in alta_xml(
        ticket(tax_breakdown=[line])
    )


def test_reverse_charge_declares_explicit_zeros():
    line = {**VAT21, "qualification": "subject_reverse", "rate": "0.00", "quota": 0}
    xml = alta_xml(ticket(tax_breakdown=[line], tax_amount=0, total_amount=1000))
    assert (
        "<sum1:CalificacionOperacion>S2</sum1:CalificacionOperacion><sum1:TipoImpositivo>0.00</sum1:TipoImpositivo>"
        in xml
    )
    assert "<sum1:CuotaRepercutida>0.00</sum1:CuotaRepercutida>" in xml


@pytest.mark.parametrize(
    ("qualification", "code"), [("not_subject", "N1"), ("not_subject_location", "N2")]
)
def test_a_line_not_subject_carries_no_rate_nor_quota(qualification, code):
    line = {**VAT21, "qualification": qualification, "rate": "0.00", "quota": 0}
    xml = alta_xml(ticket(tax_breakdown=[line], tax_amount=0, total_amount=1000))
    assert f"<sum1:CalificacionOperacion>{code}</sum1:CalificacionOperacion>" in xml
    assert "TipoImpositivo" not in xml and "CuotaRepercutida" not in xml


@pytest.mark.parametrize(("tax", "regime"), [("vat", "08"), ("igic", "20")])
def test_a_regime_located_elsewhere_is_always_n2(tax, regime):
    line = {**VAT21, "tax": tax, "regime": regime}
    assert "<sum1:CalificacionOperacion>N2</sum1:CalificacionOperacion>" in alta_xml(
        ticket(tax_breakdown=[line])
    )


def test_the_breakdown_is_ordered_by_key_and_the_higher_rate_first():
    lines = [
        {**VAT21, "rate": "10.00", "quota": 100},
        {**VAT21, "tax": "igic", "rate": "7.00", "quota": 70},
        {**VAT21},
    ]
    xml = alta_xml(ticket(tax_breakdown=lines, tax_amount=380, total_amount=3380))
    assert (
        xml.index("21.00")
        < xml.index("10.00")
        < xml.index("<sum1:Impuesto>03</sum1:Impuesto>")
    )


def test_a_breakdown_of_twelve_keys_is_declared_whole():
    lines = [
        {**VAT21, "rate": f"{rate}.00", "quota": rate * 10} for rate in range(1, 13)
    ]
    assert alta_xml(ticket(tax_breakdown=lines)).count("<sum1:DetalleDesglose>") == 12


def test_a_breakdown_of_more_than_twelve_keys_is_refused_never_trimmed():
    # The XSD admits 12 DetalleDesglose: dropping the rest would declare less tax than was charged.
    lines = [
        {**VAT21, "rate": f"{rate}.00", "quota": rate * 10} for rate in range(1, 14)
    ]
    with pytest.raises(envelope.UndeclarableRecord, match="13"):
        alta_xml(ticket(tax_breakdown=lines))


def test_a_breakdown_without_lines_is_refused():
    with pytest.raises(envelope.UndeclarableRecord):
        alta_xml(ticket(tax_breakdown=[]))
