"""The recipient of an alta: none on a simplified ticket, a NIF for a Spanish one, an IDOtro for anyone else."""

from apps.verifactu.tests.envelope_tickets import alta_xml, ticket


def test_a_simplified_ticket_names_no_recipient():
    assert "Destinatarios" not in alta_xml(ticket())


def test_a_spanish_recipient_is_a_nif_without_its_es_prefix():
    xml = alta_xml(
        ticket(
            invoice_type="F1",
            recipient_name="Talleres SL",
            recipient_tax_id="ESB12345674",
            recipient_country="ES",
        )
    )
    assert (
        "<sum1:Destinatarios><sum1:IDDestinatario><sum1:NombreRazon>Talleres SL</sum1:NombreRazon>"
        "<sum1:NIF>B12345674</sum1:NIF></sum1:IDDestinatario></sum1:Destinatarios><sum1:Desglose>"
    ) in xml


def test_an_eu_vat_number_without_its_prefix_takes_the_countrys():
    xml = alta_xml(
        ticket(
            invoice_type="F1",
            recipient_name="GmbH",
            recipient_tax_id="123456789",
            recipient_country="DE",
        )
    )
    assert (
        "<sum1:IDOtro><sum1:CodigoPais>DE</sum1:CodigoPais><sum1:IDType>02</sum1:IDType><sum1:ID>DE123456789</sum1:ID></sum1:IDOtro>"
        in xml
    )


def test_a_foreign_id_without_a_declared_kind_is_an_id_of_the_country_of_residence():
    xml = alta_xml(
        ticket(
            invoice_type="F1",
            recipient_name="Inc",
            recipient_tax_id="12-345",
            recipient_country="US",
        )
    )
    assert (
        "<sum1:CodigoPais>US</sum1:CodigoPais><sum1:IDType>04</sum1:IDType><sum1:ID>12345</sum1:ID>"
        in xml
    )


def test_without_a_country_a_vat_prefix_decides():
    xml = alta_xml(
        ticket(
            invoice_type="F1", recipient_name="Sarl", recipient_tax_id="FR12345678901"
        )
    )
    assert (
        "<sum1:CodigoPais>FR</sum1:CodigoPais><sum1:IDType>02</sum1:IDType><sum1:ID>FR12345678901</sum1:ID>"
        in xml
    )


def test_a_foreign_id_is_cut_at_twenty_characters():
    xml = alta_xml(
        ticket(
            invoice_type="F1",
            recipient_name="X",
            recipient_tax_id="A" * 30,
            recipient_country="US",
            recipient_id_type="06",
        )
    )
    assert f"<sum1:ID>{'A' * 20}</sum1:ID>" in xml
