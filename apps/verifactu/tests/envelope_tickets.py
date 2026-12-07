"""What the tests of the XML share: the system that declares, a ticket's alta and the record it becomes."""

import datetime as dt

from apps.verifactu import envelope_records
from apps.verifactu.envelope import AltaData, ChainLink
from apps.verifactu.producer import SystemInfo

SYSTEM = SystemInfo(
    name="ERPLORA CLOUD SL",
    nif="B27593136",
    system_name="ERPlora Hub",
    system_id="EC",
    version="dev",
    installation="a",
    only_verifactu="S",
    multi_ot="S",
    multiple_ot="N",
)
DAY = dt.date(2026, 10, 14)
TS = "2026-10-14T10:00:00+02:00"
VAT21 = {
    "tax": "vat",
    "regime": "",
    "qualification": "subject",
    "exempt_reason": "",
    "rate": "21.00",
    "surcharge_rate": "0.00",
    "base": 1000,
    "quota": 210,
    "surcharge_quota": 0,
}


def ticket(**more) -> AltaData:
    fields = {
        "issuer_nif": "B12345674",
        "issuer_name": "Peluquería Ana SL",
        "number": "TICKET-2026-000001",
        "issue_date": DAY,
        "invoice_type": "F2",
        "description": "Venta 20261014-0001",
        "tax_breakdown": [VAT21],
        "tax_amount": 210,
        "total_amount": 1210,
    }
    fields.update(more)
    return AltaData(**fields)


def alta_xml(data: AltaData, previous: ChainLink | None = None) -> str:
    return envelope_records.registro_alta(
        data, previous=previous, system=SYSTEM, generated_at=TS, fingerprint="A" * 64
    )
