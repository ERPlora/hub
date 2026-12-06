"""A record of the chain: the ``RegistroAlta`` of an issued invoice and the ``RegistroAnulacion`` of one issued
by error."""

from apps.verifactu.chain import format_amount, format_date
from apps.verifactu.envelope import AltaData, AnulacionData, ChainLink, UndeclarableRecord, _element
from apps.verifactu.envelope_breakdown import _desglose
from apps.verifactu.envelope_recipient import _destinatarios
from apps.verifactu.producer import SystemInfo

RECTIFYING_TYPES = ("R1", "R2", "R3", "R4", "R5")
BY_SUBSTITUTION = "S"
BY_DIFFERENCES = "I"


# The rectification and substitution blocks


def _refs(block: str, item: str, refs: tuple) -> str:
    if not refs:
        return ""
    inner = "".join(
        f"<sum1:{item}>{_element('IDEmisorFactura', ref.issuer_nif)}{_element('NumSerieFactura', ref.number)}"
        f"{_element('FechaExpedicionFactura', format_date(ref.issue_date))}</sum1:{item}>"
        for ref in refs
    )
    return f"<sum1:{block}>{inner}</sum1:{block}>"


def _rectification(data: AltaData) -> str:
    if data.invoice_type not in RECTIFYING_TYPES:
        return ""
    kind = data.rectification_kind or (
        BY_SUBSTITUTION if data.rectified_base_amount is not None else BY_DIFFERENCES
    )
    if kind not in (BY_SUBSTITUTION, BY_DIFFERENCES):
        raise UndeclarableRecord(f"TipoRectificativa {kind!r} is neither S nor I.")
    out = _element("TipoRectificativa", kind) + _refs(
        "FacturasRectificadas", "IDFacturaRectificada", data.rectified
    )
    return out


def _amounts_rectified(data: AltaData) -> str:
    """``ImporteRectificacion``: only a rectification by substitution, and never with invented zeros."""
    if (
        data.invoice_type not in RECTIFYING_TYPES
        or (data.rectification_kind or "") != BY_SUBSTITUTION
    ):
        return ""
    if data.rectified_base_amount is None or data.rectified_tax_amount is None:
        raise UndeclarableRecord(
            "A rectification by substitution needs the rectified base and quota (ImporteRectificacion)."
        )
    return (
        "<sum1:ImporteRectificacion>"
        f"{_element('BaseRectificada', format_amount(data.rectified_base_amount))}"
        f"{_element('CuotaRectificada', format_amount(data.rectified_tax_amount))}"
        "</sum1:ImporteRectificacion>"
    )


# The chain and the system


def _encadenamiento(previous: ChainLink | None) -> str:
    if previous is None:
        return "<sum1:Encadenamiento><sum1:PrimerRegistro>S</sum1:PrimerRegistro></sum1:Encadenamiento>"
    return (
        "<sum1:Encadenamiento><sum1:RegistroAnterior>"
        f"{_element('IDEmisorFactura', previous.issuer_nif)}{_element('NumSerieFactura', previous.number)}"
        f"{_element('FechaExpedicionFactura', format_date(previous.issue_date))}"
        f"{_element('Huella', previous.fingerprint)}"
        "</sum1:RegistroAnterior></sum1:Encadenamiento>"
    )


def _sistema(system: SystemInfo) -> str:
    return (
        "<sum1:SistemaInformatico>"
        f"{_element('NombreRazon', system.name)}{_element('NIF', system.nif)}"
        f"{_element('NombreSistemaInformatico', system.system_name)}"
        f"{_element('IdSistemaInformatico', system.system_id)}{_element('Version', system.version)}"
        f"{_element('NumeroInstalacion', system.installation)}"
        f"{_element('TipoUsoPosibleSoloVerifactu', system.only_verifactu)}"
        f"{_element('TipoUsoPosibleMultiOT', system.multi_ot)}"
        f"{_element('IndicadorMultiplesOT', system.multiple_ot)}"
        "</sum1:SistemaInformatico>"
    )


def _tail(
    previous: ChainLink | None, system: SystemInfo, generated_at: str, fingerprint: str
) -> str:
    return (
        f"{_encadenamiento(previous)}{_sistema(system)}"
        f"{_element('FechaHoraHusoGenRegistro', generated_at)}"
        f"{_element('TipoHuella', '01')}{_element('Huella', fingerprint)}"
    )


# Records


def registro_alta(
    data: AltaData,
    *,
    previous: ChainLink | None,
    system: SystemInfo,
    generated_at: str,
    fingerprint: str,
) -> str:
    """The ``RegistroAlta`` of an issued invoice."""
    correction = ""
    if data.correction:
        correction = _element("Subsanacion", "S")
        # S: the AEAT holds the invoice and a later correction was rejected; X: it holds none (the AEAT's web service
        # description, section 9.1.3).
        if data.previous_rejection in ("S", "X"):
            correction += _element("RechazoPrevio", data.previous_rejection)
    operation_date = ""
    if data.operation_date is not None and data.operation_date != data.issue_date:
        operation_date = _element("FechaOperacion", format_date(data.operation_date))
    return (
        "<sum1:RegistroAlta><sum1:IDVersion>1.0</sum1:IDVersion><sum1:IDFactura>"
        f"{_element('IDEmisorFactura', data.issuer_nif)}{_element('NumSerieFactura', data.number)}"
        f"{_element('FechaExpedicionFactura', format_date(data.issue_date))}</sum1:IDFactura>"
        f"{_element('NombreRazonEmisor', data.issuer_name)}{correction}"
        f"{_element('TipoFactura', data.invoice_type)}"
        f"{_rectification(data)}"
        f"{_refs('FacturasSustituidas', 'IDFacturaSustituida', data.substituted)}"
        f"{_amounts_rectified(data)}{operation_date}"
        f"{_element('DescripcionOperacion', data.description)}"
        f"{_destinatarios(data)}"
        f"<sum1:Desglose>{_desglose(data.tax_breakdown)}</sum1:Desglose>"
        f"{_element('CuotaTotal', format_amount(data.tax_amount))}"
        f"{_element('ImporteTotal', format_amount(data.total_amount))}"
        f"{_tail(previous, system, generated_at, fingerprint)}"
        "</sum1:RegistroAlta>"
    )


def registro_anulacion(
    data: AnulacionData,
    *,
    previous: ChainLink | None,
    system: SystemInfo,
    generated_at: str,
    fingerprint: str,
) -> str:
    """The ``RegistroAnulacion`` of an invoice issued by error."""
    rejection = _element("RechazoPrevio", "S") if data.previous_rejection == "S" else ""
    return (
        "<sum1:RegistroAnulacion><sum1:IDVersion>1.0</sum1:IDVersion><sum1:IDFactura>"
        f"{_element('IDEmisorFacturaAnulada', data.issuer_nif)}"
        f"{_element('NumSerieFacturaAnulada', data.number)}"
        f"{_element('FechaExpedicionFacturaAnulada', format_date(data.issue_date))}</sum1:IDFactura>"
        f"{rejection}{_tail(previous, system, generated_at, fingerprint)}"
        "</sum1:RegistroAnulacion>"
    )
