"""The XML of a record: what the engine did not emit (FechaOperacion, Subsanacion, RechazoPrevio), the
rectification and substitution blocks, the chain and the anulación."""

import datetime as dt

import pytest

from apps.verifactu import envelope, envelope_records
from apps.verifactu.envelope import AnulacionData, ChainLink, InvoiceRef
from apps.verifactu.tests.envelope_tickets import DAY, SYSTEM, TS, VAT21, alta_xml, ticket


def test_the_operation_date_goes_only_when_it_differs():
    assert "FechaOperacion" not in alta_xml(ticket(operation_date=DAY))
    xml = alta_xml(ticket(operation_date=dt.date(2026, 10, 13)))
    assert (
        "<sum1:FechaOperacion>13-10-2026</sum1:FechaOperacion><sum1:DescripcionOperacion>"
        in xml
    )


def test_a_rectifying_invoice_by_differences_names_what_it_rectifies():
    data = ticket(
        invoice_type="R5",
        number="RECT-2026-000001",
        rectification_kind="I",
        rectified=(
            InvoiceRef("B12345674", "TICKET-2026-000001", dt.date(2026, 10, 13)),
        ),
        tax_amount=-210,
        total_amount=-1210,
        tax_breakdown=[{**VAT21, "base": -1000, "quota": -210}],
    )
    xml = alta_xml(data)
    assert (
        "<sum1:TipoFactura>R5</sum1:TipoFactura><sum1:TipoRectificativa>I</sum1:TipoRectificativa>"
        "<sum1:FacturasRectificadas><sum1:IDFacturaRectificada><sum1:IDEmisorFactura>B12345674</sum1:IDEmisorFactura>"
        "<sum1:NumSerieFactura>TICKET-2026-000001</sum1:NumSerieFactura>"
        "<sum1:FechaExpedicionFactura>13-10-2026</sum1:FechaExpedicionFactura></sum1:IDFacturaRectificada>"
        "</sum1:FacturasRectificadas><sum1:DescripcionOperacion>"
    ) in xml
    assert (
        "<sum1:CuotaTotal>-2.10</sum1:CuotaTotal><sum1:ImporteTotal>-12.10</sum1:ImporteTotal>"
        in xml
    )
    assert "ImporteRectificacion" not in xml


def test_a_rectifying_invoice_without_its_kind_is_by_differences():
    xml = alta_xml(ticket(invoice_type="R1", rectification_kind=""))
    assert "<sum1:TipoRectificativa>I</sum1:TipoRectificativa>" in xml


def test_a_rectification_by_substitution_needs_its_rectified_amounts():
    with pytest.raises(envelope.UndeclarableRecord):
        alta_xml(ticket(invoice_type="R1", rectification_kind="S"))
    xml = alta_xml(
        ticket(
            invoice_type="R1",
            rectification_kind="S",
            rectified_base_amount=1000,
            rectified_tax_amount=210,
        )
    )
    assert (
        "<sum1:ImporteRectificacion><sum1:BaseRectificada>10.00</sum1:BaseRectificada>"
        "<sum1:CuotaRectificada>2.10</sum1:CuotaRectificada></sum1:ImporteRectificacion>"
    ) in xml


def test_an_ordinary_invoice_carries_no_rectification_block():
    xml = alta_xml(ticket(invoice_type="F1", rectification_kind="I"))
    assert "TipoRectificativa" not in xml


def test_an_f3_declares_the_ticket_it_replaces():
    data = ticket(
        invoice_type="F3",
        substituted=(
            InvoiceRef("B12345674", "TICKET-2026-000145", dt.date(2026, 6, 8)),
        ),
        recipient_name="Talleres SL",
        recipient_tax_id="B12345674",
    )
    xml = alta_xml(data)
    assert (
        "<sum1:TipoFactura>F3</sum1:TipoFactura><sum1:FacturasSustituidas><sum1:IDFacturaSustituida>"
        "<sum1:IDEmisorFactura>B12345674</sum1:IDEmisorFactura><sum1:NumSerieFactura>TICKET-2026-000145</sum1:NumSerieFactura>"
        "<sum1:FechaExpedicionFactura>08-06-2026</sum1:FechaExpedicionFactura></sum1:IDFacturaSustituida>"
        "</sum1:FacturasSustituidas><sum1:DescripcionOperacion>"
    ) in xml


@pytest.mark.parametrize(
    ("previous_rejection", "expected"),
    [
        # The AEAT's web service description, section 9.1.3: the initial alta was rejected, so the invoice is not in
        # the AEAT yet.
        ("X", "<sum1:RechazoPrevio>X</sum1:RechazoPrevio>"),
        # The AEAT holds the invoice and a later correction of it was rejected.
        ("S", "<sum1:RechazoPrevio>S</sum1:RechazoPrevio>"),
        # Same description, section 9.1.2: the usual correction of a record the AEAT holds.
        ("N", ""),
    ],
)
def test_a_correction_says_subsanacion_and_its_previous_rejection(
    previous_rejection, expected
):
    xml = alta_xml(ticket(correction=True, previous_rejection=previous_rejection))
    assert (
        f"<sum1:NombreRazonEmisor>Peluquería Ana SL</sum1:NombreRazonEmisor><sum1:Subsanacion>S</sum1:Subsanacion>{expected}<sum1:TipoFactura>"
        in xml
    )


def test_an_original_alta_says_nothing_of_corrections():
    xml = alta_xml(ticket())
    assert "Subsanacion" not in xml and "RechazoPrevio" not in xml


def test_the_first_record_of_a_chain_says_so():
    assert (
        "<sum1:Encadenamiento><sum1:PrimerRegistro>S</sum1:PrimerRegistro></sum1:Encadenamiento>"
        in alta_xml(ticket())
    )


def test_the_next_record_names_its_previous_one():
    previous = ChainLink(
        "B12345674", "TICKET-2026-000001", dt.date(2026, 10, 13), "B" * 64
    )
    xml = alta_xml(ticket(number="TICKET-2026-000002"), previous)
    assert (
        "<sum1:Encadenamiento><sum1:RegistroAnterior><sum1:IDEmisorFactura>B12345674</sum1:IDEmisorFactura>"
        "<sum1:NumSerieFactura>TICKET-2026-000001</sum1:NumSerieFactura>"
        f"<sum1:FechaExpedicionFactura>13-10-2026</sum1:FechaExpedicionFactura><sum1:Huella>{'B' * 64}</sum1:Huella>"
        "</sum1:RegistroAnterior></sum1:Encadenamiento>"
    ) in xml


def test_an_anulacion_names_the_cancelled_invoice_and_carries_no_amounts():
    data = AnulacionData(
        issuer_nif="B12345674", number="TICKET-2026-000001", issue_date=DAY
    )
    xml = envelope_records.registro_anulacion(
        data, previous=None, system=SYSTEM, generated_at=TS, fingerprint="C" * 64
    )
    assert xml.startswith(
        "<sum1:RegistroAnulacion><sum1:IDVersion>1.0</sum1:IDVersion><sum1:IDFactura>"
        "<sum1:IDEmisorFacturaAnulada>B12345674</sum1:IDEmisorFacturaAnulada>"
        "<sum1:NumSerieFacturaAnulada>TICKET-2026-000001</sum1:NumSerieFacturaAnulada>"
        "<sum1:FechaExpedicionFacturaAnulada>14-10-2026</sum1:FechaExpedicionFacturaAnulada></sum1:IDFactura>"
        "<sum1:Encadenamiento>"
    )
    assert xml.endswith(
        f"<sum1:TipoHuella>01</sum1:TipoHuella><sum1:Huella>{'C' * 64}</sum1:Huella></sum1:RegistroAnulacion>"
    )
    assert "ImporteTotal" not in xml and "TipoFactura" not in xml


def test_an_anulacion_after_a_rejected_anulacion_says_so():
    # The AEAT's web service description, section 9.2.2: the invoice is in the AEAT and the earlier anulación of it was
    # rejected.
    data = AnulacionData(
        issuer_nif="B12345674", number="T-1", issue_date=DAY, previous_rejection="S"
    )
    xml = envelope_records.registro_anulacion(
        data, previous=None, system=SYSTEM, generated_at=TS, fingerprint="C" * 64
    )
    assert (
        "</sum1:IDFactura><sum1:RechazoPrevio>S</sum1:RechazoPrevio><sum1:Encadenamiento>"
        in xml
    )
