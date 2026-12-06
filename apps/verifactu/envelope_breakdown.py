"""The ``Desglose`` of an alta: Invoicing's ``tax_breakdown``, one ``DetalleDesglose`` per fiscal key."""

from dataclasses import dataclass
from decimal import Decimal

from apps.verifactu.chain import format_amount, format_rate
from apps.verifactu.envelope import UndeclarableRecord, _element

#: ``DetalleDesglose`` is ``maxOccurs="12"``.
MAX_BREAKDOWN_LINES = 12
#: ``Impuesto`` (L1): what is not recognised is VAT, the AEAT's own default.
TAX_CODES = {
    "igic": "03",
    "03": "03",
    "ipsi": "02",
    "02": "02",
    "other": "05",
    "otros": "05",
    "05": "05",
}
QUALIFICATION_CODES = {
    "subject_reverse": "S2",
    "not_subject": "N1",
    "not_subject_location": "N2",
}


@dataclass(frozen=True)
class _Detail:
    tax: str
    regime: str
    qualification: str  # S1, S2, N1, N2 or "" (exempt)
    exempt: str  # E1…E8 or ""
    rate: Decimal
    base: int
    quota: int
    surcharge_rate: Decimal
    surcharge_quota: int

    @property
    def carries_amounts(self) -> bool:
        # Exempt and N1/N2 carry neither rate nor quota (the AEAT's validations, section 15.5 and error 1237);
        # S2 carries explicit zeros.
        return not self.exempt and self.qualification not in ("N1", "N2")

    @property
    def has_surcharge(self) -> bool:
        return self.surcharge_rate != 0 or self.surcharge_quota != 0

    def render(self) -> str:
        out = [_element("Impuesto", self.tax), _element("ClaveRegimen", self.regime)]
        out.append(
            _element("OperacionExenta", self.exempt)
            if self.exempt
            else _element("CalificacionOperacion", self.qualification)
        )
        if self.carries_amounts:
            out.append(_element("TipoImpositivo", format_rate(self.rate)))
        out.append(_element("BaseImponibleOimporteNoSujeto", format_amount(self.base)))
        if self.carries_amounts:
            out.append(_element("CuotaRepercutida", format_amount(self.quota)))
            if self.has_surcharge:
                out.append(
                    _element(
                        "TipoRecargoEquivalencia", format_rate(self.surcharge_rate)
                    )
                )
                out.append(
                    _element(
                        "CuotaRecargoEquivalencia", format_amount(self.surcharge_quota)
                    )
                )
        return f"<sum1:DetalleDesglose>{''.join(out)}</sum1:DetalleDesglose>"


def _detail(entry: dict) -> _Detail:
    try:
        tax = TAX_CODES.get(str(entry.get("tax", "")).strip().lower(), "01")
        regime = str(entry.get("regime") or "").strip() or "01"
        qualification_name = (
            str(entry.get("qualification") or "subject").strip().lower()
        )
        exempt = ""
        qualification = QUALIFICATION_CODES.get(qualification_name, "S1")
        if qualification_name == "exempt":
            qualification = ""
            exempt = str(entry.get("exempt_reason") or "").strip().upper() or "E6"
        # The AEAT's validations, section 15.6.6: a regime located in the Canaries, Ceuta or Melilla (08), or IGIC's 20,
        # is always N2.
        if qualification and (regime == "08" or (tax == "03" and regime == "20")):
            qualification = "N2"
        return _Detail(
            tax=tax,
            regime=regime,
            qualification=qualification,
            exempt=exempt,
            rate=Decimal(str(entry.get("rate") or "0")),
            base=int(entry["base"]),
            quota=int(entry.get("quota") or 0),
            surcharge_rate=Decimal(str(entry.get("surcharge_rate") or "0")),
            surcharge_quota=int(entry.get("surcharge_quota") or 0),
        )
    except (KeyError, TypeError, ValueError, ArithmeticError) as error:
        raise UndeclarableRecord(
            f"A breakdown entry cannot be read: {entry!r} ({error})."
        ) from None


def _desglose(entries: list) -> str:
    details = [_detail(entry) for entry in entries if isinstance(entry, dict)]
    if not details:
        raise UndeclarableRecord(
            "The breakdown has no line: the AEAT admits no empty Desglose."
        )
    if len(details) > MAX_BREAKDOWN_LINES:
        # Never trimmed: dropping a line would declare less than was charged.
        raise UndeclarableRecord(
            f"The breakdown has {len(details)} lines: the AEAT admits {MAX_BREAKDOWN_LINES}."
        )
    # Stable order: the XML never depends on how the producer built the list; the higher rate first.
    details.sort(key=lambda d: (d.tax, d.regime, d.exempt, d.qualification, -d.rate))
    return "".join(detail.render() for detail in details)
