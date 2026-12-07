"""The XML VeriFactu speaks (VERIFACTU-F13–F15, F24, F27, F30): a record (``RegistroAlta`` /
``RegistroAnulacion``), the submission that carries records (``RegFactuSistemaFacturacion`` in its SOAP
envelope) and the query (``ConsultaFactuSistemaFacturacion``).

Pure functions, no ORM. A port, byte for byte, of the current engine's ``aeat::build_soap`` (hub
``crates/plugins/verifactu/src/aeat.rs``), whose envelopes the AEAT's preproduction accepted: the 19 kept in
``tests/fixtures/*_sent_*.xml`` are rebuilt identical by ``tests/test_envelope.py``. Added here: the operation
date (``FechaOperacion``, when it is not the issue date), ``Subsanacion`` / ``RechazoPrevio`` (VERIFACTU-F24)
and a submission of several records under one header (up to 1,000 of one obligado).

Amounts arrive in cents with their sign and become euros only here; the breakdown is Invoicing's
``tax_breakdown`` (one entry per fiscal key). Every element goes in the order of its ``xs:sequence`` of
``SuministroInformacion.xsd``; ``xsd.py`` checks the result against the real schemas.

The record has its own module, ``envelope_records.py``, and the alta's two largest blocks theirs:
``envelope_breakdown.py`` (``Desglose``) and ``envelope_recipient.py`` (``Destinatarios``). This one keeps what
they all share (the data a record declares, how a value becomes an element and the refusal) and the submission
and the query that carry them.
"""

import re
from dataclasses import dataclass

from apps.verifactu.chain import format_date

__all__ = [
    "AltaData",
    "AnulacionData",
    "ChainLink",
    "InvoiceRef",
    "UndeclarableRecord",
    "query",
    "registros_of",
    "submission",
]

SUM = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd"
SUM1 = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd"
CON = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd"
SOAPENV = "http://schemas.xmlsoap.org/soap/envelope/"

#: ``RegistroFactura`` admits 1,000 per submission.
MAX_RECORDS = 1000


class UndeclarableRecord(ValueError):
    """What cannot be declared to the AEAT: it stops here, before a chain number or the network."""


@dataclass(frozen=True)
class InvoiceRef:
    """An invoice another one rectifies or replaces (``IDFacturaARType``)."""

    issuer_nif: str
    number: str
    issue_date: object


@dataclass(frozen=True)
class ChainLink:
    """The previous record of the chain, as ``Encadenamiento/RegistroAnterior`` names it."""

    issuer_nif: str
    number: str
    issue_date: object
    fingerprint: str


@dataclass(frozen=True)
class AltaData:
    """What an alta declares of an issued invoice (amounts in cents, with their sign)."""

    issuer_nif: str
    issuer_name: str
    number: str
    issue_date: object
    invoice_type: str
    description: str
    tax_breakdown: list
    tax_amount: int
    total_amount: int
    operation_date: object = None
    rectification_kind: str = ""
    rectified: tuple = ()
    substituted: tuple = ()
    rectified_base_amount: int | None = None
    rectified_tax_amount: int | None = None
    recipient_name: str = ""
    recipient_tax_id: str = ""
    recipient_country: str = ""
    recipient_id_type: str = ""
    correction: bool = False
    previous_rejection: str = ""


@dataclass(frozen=True)
class AnulacionData:
    """What an anulación declares: the invoice it cancels."""

    issuer_nif: str
    number: str
    issue_date: object
    previous_rejection: str = ""


def _esc(value: object) -> str:
    return (
        str(value)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&apos;")
    )


def _element(name: str, value: object) -> str:
    return f"<sum1:{name}>{_esc(value)}</sum1:{name}>"


# Submissions and queries


def submission(
    *,
    obligado_name: str,
    obligado_nif: str,
    registros: list[str],
    representative: tuple[str, str] | None = None,
    incident: bool = False,
) -> str:
    """The SOAP envelope of one submission: one header, then each record in chain order.

    ``representative`` = (name, NIF) of whoever presents (ERPlora with its seal) when it is not the obligado;
    ``incident`` declares a late submission (``RemisionVoluntaria/Incidencia = S``). Neither enters a
    fingerprint: the header is the envelope's, not a record's.
    """
    if not registros:
        raise UndeclarableRecord("A submission carries at least one record.")
    if len(registros) > MAX_RECORDS:
        raise UndeclarableRecord(f"A submission carries at most {MAX_RECORDS} records.")
    header = (
        f"<sum1:ObligadoEmision>{_element('NombreRazon', obligado_name)}{_element('NIF', obligado_nif)}"
        "</sum1:ObligadoEmision>"
    )
    if representative is not None:
        name, nif = (part.strip() for part in representative)
        if name and nif and nif.upper() != obligado_nif.strip().upper():
            header += f"<sum1:Representante>{_element('NombreRazon', name)}{_element('NIF', nif)}</sum1:Representante>"
    if incident:
        header += "<sum1:RemisionVoluntaria><sum1:Incidencia>S</sum1:Incidencia></sum1:RemisionVoluntaria>"
    body = "".join(
        f"<sum:RegistroFactura>{registro}</sum:RegistroFactura>"
        for registro in registros
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        f'<soapenv:Envelope xmlns:soapenv="{SOAPENV}" xmlns:sum="{SUM}" xmlns:sum1="{SUM1}">'
        "<soapenv:Header/><soapenv:Body><sum:RegFactuSistemaFacturacion>"
        f"<sum:Cabecera>{header}</sum:Cabecera>{body}"
        "</sum:RegFactuSistemaFacturacion></soapenv:Body></soapenv:Envelope>"
    )


_REGISTRO = re.compile(r"<sum:RegistroFactura>(.*?)</sum:RegistroFactura>", re.DOTALL)


def registros_of(whole: str) -> list[str]:
    """The records a submission built by :func:`submission` carries, in order."""
    return _REGISTRO.findall(whole)


def _page_key(after: InvoiceRef | None) -> str:
    if after is None:
        return ""
    return (
        f"<con:ClavePaginacion>{_element('IDEmisorFactura', after.issuer_nif)}"
        f"{_element('NumSerieFactura', after.number)}"
        f"{_element('FechaExpedicionFactura', format_date(after.issue_date))}</con:ClavePaginacion>"
    )


def query(  # noqa: PLR0913
    *,
    obligado_nif: str,
    obligado_name: str,
    year: int,
    month: int,
    represented: bool = False,
    after: InvoiceRef | None = None,
) -> str:
    """``ConsultaFactuSistemaFacturacion`` of one obligado and month (``Periodo`` is mandatory).

    Through ERPlora (``represented``) the query raises ``IndicadorRepresentante``: unlike the alta, its header
    has no ``Representante`` block, only the flag (AEAT fault 4112 otherwise). ``after``: the next page, after
    the record the previous answer named in its ``ClavePaginacion`` (the AEAT's web service description,
    section 6.4.3).
    """
    if not obligado_nif.strip():
        raise UndeclarableRecord("The query needs the obligado's NIF.")
    if not obligado_name.strip():
        raise UndeclarableRecord(
            "The query needs the obligado's name (ObligadoEmisionConsultaType)."
        )
    flag = (
        "<sum1:IndicadorRepresentante>S</sum1:IndicadorRepresentante>"
        if represented
        else ""
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        f'<soapenv:Envelope xmlns:soapenv="{SOAPENV}" xmlns:con="{CON}" xmlns:sum1="{SUM1}">'
        "<soapenv:Header/><soapenv:Body><con:ConsultaFactuSistemaFacturacion>"
        "<con:Cabecera><sum1:IDVersion>1.0</sum1:IDVersion><sum1:ObligadoEmision>"
        f"{_element('NombreRazon', obligado_name)}{_element('NIF', obligado_nif)}"
        f"</sum1:ObligadoEmision>{flag}</con:Cabecera>"
        "<con:FiltroConsulta><con:PeriodoImputacion>"
        f"{_element('Ejercicio', f'{year:04d}')}{_element('Periodo', f'{month:02d}')}"
        f"</con:PeriodoImputacion>{_page_key(after)}</con:FiltroConsulta>"
        "</con:ConsultaFactuSistemaFacturacion></soapenv:Body></soapenv:Envelope>"
    )
