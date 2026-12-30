"""The software producer's facts (VERIFACTU-F12): the ``SistemaInformatico`` block of every record.

The manufacturer's identity and the product's capabilities are constants **in code** on purpose: they are what
ERPlora's signed responsible declaration states (art. 13 RRSIF; the SaaS's ``public/declaracion/v1``), they
change only with a new declaration (review and git history, never a form), and a typo would be AEAT error 1100
on every record of every business. ``IndicadorMultiplesOT`` is a constant too: ERPlora is one platform for many
businesses, a system that serves several taxpayers by definition, so it is «S» on every record and owes nothing to
the account. So is ``Version`` (``FISCAL_VERSION``): the version of the invoicing system a declaration names (art.
15.1.c of Orden HAC/1177/2024), not the release of the Hub, which changes with every deploy. It goes up, with a
declaration of its own, only when what is declared changes: the components, the way records reach the AEAT or what a
record holds. One fact is not ERPlora's to state once for all: ``NumeroInstalacion``, this business's installation,
the key of its scope.
"""

from dataclasses import dataclass

from django.conf import settings

#: What the signed declaration v1 states, keyed by the literal AEAT element names.
MANUFACTURER = {
    "NombreRazon": "ERPLORA CLOUD SL",
    "NIF": "B27593136",
    "NombreSistemaInformatico": "ERPlora Hub",
    "IdSistemaInformatico": "EC",
    "TipoUsoPosibleSoloVerifactu": "S",
    "TipoUsoPosibleMultiOT": "S",
}
#: IndicadorMultiplesOT: ERPlora serves several taxpayers, always.
MULTIPLE_OT = "S"
#: ``Version`` of every record, at most 50 characters (TextMax50Type of the schema).
FISCAL_VERSION = "2.0"
DECLARATION_VERSION = "v1"
DECLARATION_PATH = f"/legal/declaracion-responsable/{DECLARATION_VERSION}/"
#: TextMax100Type of the schema.
INSTALLATION_MAX_LENGTH = 100


@dataclass(frozen=True)
class SystemInfo:
    """``SistemaInformatico``, in the order of its ``xs:sequence``."""

    name: str
    nif: str
    system_name: str
    system_id: str
    version: str
    installation: str
    only_verifactu: str
    multi_ot: str
    multiple_ot: str


def system_info(*, installation: str) -> SystemInfo:
    """The block of this installation."""
    return SystemInfo(
        name=MANUFACTURER["NombreRazon"],
        nif=MANUFACTURER["NIF"],
        system_name=MANUFACTURER["NombreSistemaInformatico"],
        system_id=MANUFACTURER["IdSistemaInformatico"],
        version=FISCAL_VERSION,
        installation=installation[:INSTALLATION_MAX_LENGTH],
        only_verifactu=MANUFACTURER["TipoUsoPosibleSoloVerifactu"],
        multi_ot=MANUFACTURER["TipoUsoPosibleMultiOT"],
        multiple_ot=MULTIPLE_OT,
    )


def declaration_url() -> str:
    """The signed declaration's public page on erplora.com."""
    return f"{settings.SAAS_URL.rstrip('/')}{DECLARATION_PATH}"
