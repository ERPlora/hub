"""The XML of a submission and of a query (VERIFACTU-F13–F15, F24, F27, F30).

**Golden**: the 19 envelopes the current engine sent to the AEAT's preproduction and the AEAT accepted
(``fixtures/*_sent_*.xml``, hub ``crates/plugins/verifactu/tests/fixtures``) are rebuilt from their own data and
must come out identical, byte for byte, and their fingerprints must be the ones this chain computes. The rest
pins what the engine did not emit in a submission (a batch, the incidence and the representative), the escaping
and the query. The rules of a record, its breakdown and its recipient are in ``test_envelope_records.py``,
``test_envelope_breakdown.py`` and ``test_envelope_recipient.py``.
"""

from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree as ET

import pytest

from apps.verifactu import chain, envelope, envelope_records
from apps.verifactu.envelope import AltaData, ChainLink
from apps.verifactu.producer import SystemInfo
from apps.verifactu.tests.envelope_tickets import DAY, alta_xml, ticket

FIXTURES = Path(__file__).parent / "fixtures"
SENT = sorted(FIXTURES.glob("*_sent_*.xml"))
NS = {
    "soapenv": "http://schemas.xmlsoap.org/soap/envelope/",
    "sum": envelope.SUM,
    "sum1": envelope.SUM1,
}
TAXES = {"01": "vat", "02": "ipsi", "03": "igic", "05": "other"}
QUALIFICATIONS = {
    "S1": "subject",
    "S2": "subject_reverse",
    "N1": "not_subject",
    "N2": "not_subject_location",
}


def cents(text: str) -> int:
    return int((Decimal(text) * 100).to_integral_value())


def text(node, path: str, default: str = "") -> str:
    found = node.find(path, NS)
    return found.text if found is not None and found.text is not None else default


def breakdown_of(alta) -> list[dict]:
    """The XML's DetalleDesglose back to Invoicing's breakdown entries (WORKBOOK «Contrato con Facturación»)."""
    entries = []
    for detail in alta.findall("sum1:Desglose/sum1:DetalleDesglose", NS):
        exempt = text(detail, "sum1:OperacionExenta")
        entries.append(
            {
                "tax": TAXES[text(detail, "sum1:Impuesto")],
                "regime": text(detail, "sum1:ClaveRegimen"),
                "qualification": "exempt"
                if exempt
                else QUALIFICATIONS[text(detail, "sum1:CalificacionOperacion")],
                "exempt_reason": exempt,
                "rate": text(detail, "sum1:TipoImpositivo", "0.00"),
                "surcharge_rate": text(detail, "sum1:TipoRecargoEquivalencia", "0.00"),
                "base": cents(text(detail, "sum1:BaseImponibleOimporteNoSujeto")),
                "quota": cents(text(detail, "sum1:CuotaRepercutida", "0")),
                "surcharge_quota": cents(
                    text(detail, "sum1:CuotaRecargoEquivalencia", "0")
                ),
            }
        )
    return entries


def recipient_of(alta) -> dict:
    who = alta.find("sum1:Destinatarios/sum1:IDDestinatario", NS)
    if who is None:
        return {}
    other = who.find("sum1:IDOtro", NS)
    if other is None:
        return {
            "recipient_name": text(who, "sum1:NombreRazon"),
            "recipient_tax_id": text(who, "sum1:NIF"),
        }
    return {
        "recipient_name": text(who, "sum1:NombreRazon"),
        "recipient_tax_id": text(other, "sum1:ID"),
        "recipient_country": text(other, "sum1:CodigoPais"),
        "recipient_id_type": text(other, "sum1:IDType"),
    }


def rebuilt(path: Path) -> tuple[str, str, str]:
    """(the sent bytes, the envelope rebuilt from their data, the fingerprint this chain computes)."""
    sent = path.read_text(encoding="utf-8").rstrip("\n")
    root = ET.fromstring(sent)
    header = root.find(".//sum:Cabecera/sum1:ObligadoEmision", NS)
    alta = root.find(".//sum1:RegistroAlta", NS)
    data = AltaData(
        issuer_nif=text(alta, "sum1:IDFactura/sum1:IDEmisorFactura"),
        issuer_name=text(alta, "sum1:NombreRazonEmisor"),
        number=text(alta, "sum1:IDFactura/sum1:NumSerieFactura"),
        issue_date=chain.parse_date(
            text(alta, "sum1:IDFactura/sum1:FechaExpedicionFactura")
        ),
        invoice_type=text(alta, "sum1:TipoFactura"),
        description=text(alta, "sum1:DescripcionOperacion"),
        tax_breakdown=breakdown_of(alta),
        tax_amount=cents(text(alta, "sum1:CuotaTotal")),
        total_amount=cents(text(alta, "sum1:ImporteTotal")),
        **recipient_of(alta),
    )
    anterior = alta.find("sum1:Encadenamiento/sum1:RegistroAnterior", NS)
    previous = (
        None
        if anterior is None
        else ChainLink(
            issuer_nif=text(anterior, "sum1:IDEmisorFactura"),
            number=text(anterior, "sum1:NumSerieFactura"),
            issue_date=chain.parse_date(text(anterior, "sum1:FechaExpedicionFactura")),
            fingerprint=text(anterior, "sum1:Huella"),
        )
    )
    info = alta.find("sum1:SistemaInformatico", NS)
    system = SystemInfo(
        name=text(info, "sum1:NombreRazon"),
        nif=text(info, "sum1:NIF"),
        system_name=text(info, "sum1:NombreSistemaInformatico"),
        system_id=text(info, "sum1:IdSistemaInformatico"),
        version=text(info, "sum1:Version"),
        installation=text(info, "sum1:NumeroInstalacion"),
        only_verifactu=text(info, "sum1:TipoUsoPosibleSoloVerifactu"),
        multi_ot=text(info, "sum1:TipoUsoPosibleMultiOT"),
        multiple_ot=text(info, "sum1:IndicadorMultiplesOT"),
    )
    generated_at = text(alta, "sum1:FechaHoraHusoGenRegistro")
    fingerprint = chain.alta_hash(
        issuer_nif=data.issuer_nif,
        number=data.number,
        issue_date=data.issue_date,
        invoice_type=data.invoice_type,
        tax_amount=data.tax_amount,
        total_amount=data.total_amount,
        previous_hash=previous.fingerprint if previous else "",
        generated_at=generated_at,
    )
    registro = envelope_records.registro_alta(
        data,
        previous=previous,
        system=system,
        generated_at=generated_at,
        fingerprint=fingerprint,
    )
    whole = envelope.submission(
        obligado_name=text(header, "sum1:NombreRazon"),
        obligado_nif=text(header, "sum1:NIF"),
        registros=[registro],
    )
    return sent, whole, fingerprint


def test_there_are_nineteen_golden_submissions():
    assert len(SENT) == 19


@pytest.mark.parametrize("path", SENT, ids=lambda path: path.stem)
def test_an_accepted_submission_is_rebuilt_byte_for_byte(path):
    sent, whole, _ = rebuilt(path)
    assert whole == sent


@pytest.mark.parametrize("path", SENT, ids=lambda path: path.stem)
def test_the_fingerprint_the_aeat_accepted_is_the_one_this_chain_computes(path):
    sent, _, fingerprint = rebuilt(path)
    alta = ET.fromstring(sent).find(".//sum1:RegistroAlta", NS)
    assert text(alta, "sum1:Huella") == fingerprint


# What the engine did not emit, and the rules


def test_the_text_is_escaped():
    xml = alta_xml(ticket(issuer_name="Ana & Co <\"'>", description="a < b"))
    assert (
        "<sum1:NombreRazonEmisor>Ana &amp; Co &lt;&quot;&apos;&gt;</sum1:NombreRazonEmisor>"
        in xml
    )
    assert "<sum1:DescripcionOperacion>a &lt; b</sum1:DescripcionOperacion>" in xml


def test_a_submission_carries_several_records_under_one_header():
    first = alta_xml(ticket())
    second = alta_xml(ticket(number="TICKET-2026-000002"))
    whole = envelope.submission(
        obligado_name="Peluquería Ana SL",
        obligado_nif="B12345674",
        registros=[first, second],
    )
    assert whole.count("<sum:Cabecera>") == 1
    assert whole.count("<sum:RegistroFactura>") == 2
    assert whole.index("TICKET-2026-000001") < whole.index("TICKET-2026-000002")


def test_a_late_submission_declares_the_incidence_after_the_representative():
    whole = envelope.submission(
        obligado_name="Peluquería Ana SL",
        obligado_nif="B12345674",
        registros=[alta_xml(ticket())],
        representative=("ERPLORA CLOUD SL", "B27593136"),
        incident=True,
    )
    assert (
        "<sum:Cabecera><sum1:ObligadoEmision><sum1:NombreRazon>Peluquería Ana SL</sum1:NombreRazon>"
        "<sum1:NIF>B12345674</sum1:NIF></sum1:ObligadoEmision>"
        "<sum1:Representante><sum1:NombreRazon>ERPLORA CLOUD SL</sum1:NombreRazon><sum1:NIF>B27593136</sum1:NIF></sum1:Representante>"
        "<sum1:RemisionVoluntaria><sum1:Incidencia>S</sum1:Incidencia></sum1:RemisionVoluntaria></sum:Cabecera>"
    ) in whole


def test_the_obligado_never_represents_itself():
    whole = envelope.submission(
        obligado_name="ERPLORA CLOUD SL",
        obligado_nif="B27593136",
        registros=[alta_xml(ticket())],
        representative=("ERPLORA CLOUD SL", " b27593136 "),
    )
    assert "Representante" not in whole


def test_a_submission_needs_at_least_one_record_and_at_most_a_thousand():
    with pytest.raises(envelope.UndeclarableRecord):
        envelope.submission(obligado_name="A", obligado_nif="B12345674", registros=[])
    with pytest.raises(envelope.UndeclarableRecord):
        envelope.submission(
            obligado_name="A", obligado_nif="B12345674", registros=["<x/>"] * 1001
        )


def test_the_registro_is_the_one_inside_a_single_record_envelope():
    registro = alta_xml(ticket())
    whole = envelope.submission(
        obligado_name="Peluquería Ana SL",
        obligado_nif="B12345674",
        registros=[registro],
    )
    assert envelope.registros_of(whole) == [registro]


# The query (VERIFACTU-F27, F28)


def test_the_query_names_the_obligado_and_the_period():
    xml = envelope.query(
        obligado_nif="B12345674", obligado_name="Peluquería Ana SL", year=2026, month=8
    )
    assert (
        "<con:Cabecera><sum1:IDVersion>1.0</sum1:IDVersion><sum1:ObligadoEmision>"
        "<sum1:NombreRazon>Peluquería Ana SL</sum1:NombreRazon><sum1:NIF>B12345674</sum1:NIF>"
        "</sum1:ObligadoEmision></con:Cabecera><con:FiltroConsulta><con:PeriodoImputacion>"
        "<sum1:Ejercicio>2026</sum1:Ejercicio><sum1:Periodo>08</sum1:Periodo></con:PeriodoImputacion>"
    ) in xml
    assert "IndicadorRepresentante" not in xml


def test_a_query_through_erplora_raises_the_representative_flag():
    xml = envelope.query(
        obligado_nif="B12345674",
        obligado_name="Ana",
        year=2026,
        month=8,
        represented=True,
    )
    assert (
        "</sum1:ObligadoEmision><sum1:IndicadorRepresentante>S</sum1:IndicadorRepresentante></con:Cabecera>"
        in xml
    )


def test_a_query_continues_after_the_last_record_of_the_previous_page():
    # The AEAT's web service description, section 6.4.3: ClavePaginacion names the last record the previous answer
    # returned.
    xml = envelope.query(
        obligado_nif="B12345674",
        obligado_name="Ana",
        year=2026,
        month=8,
        after=envelope.InvoiceRef("B12345674", "TICKET-2026-009999", DAY),
    )
    assert (
        "</con:PeriodoImputacion><con:ClavePaginacion><sum1:IDEmisorFactura>B12345674</sum1:IDEmisorFactura>"
        "<sum1:NumSerieFactura>TICKET-2026-009999</sum1:NumSerieFactura>"
        f"<sum1:FechaExpedicionFactura>{DAY:%d-%m-%Y}</sum1:FechaExpedicionFactura></con:ClavePaginacion>"
        "</con:FiltroConsulta>"
    ) in xml


def test_a_query_needs_the_name_of_the_obligado():
    with pytest.raises(envelope.UndeclarableRecord):
        envelope.query(obligado_nif="B12345674", obligado_name=" ", year=2026, month=8)
