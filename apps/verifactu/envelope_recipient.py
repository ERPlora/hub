"""The ``Destinatarios`` of an alta: a Spanish recipient by its ``NIF``, anyone else by ``IDOtro``."""

import re

from apps.verifactu.envelope import AltaData, _element

#: ``ID`` of ``IDOtro`` is ``TextMax20Type``.
ID_OTRO_MAX_LENGTH = 20
NIF_IVA = "02"
ID_IN_COUNTRY_OF_RESIDENCE = "04"
FOREIGN_ID_TYPES = ("02", "03", "04", "05", "06", "07")
NORTHERN_IRELAND_VAT_PREFIX = "XI"
#: The VAT prefixes of the EU member states but Spain → their ISO code (only Greece differs).
EU_VAT_PREFIXES = {
    "AT": "AT",
    "BE": "BE",
    "BG": "BG",
    "CY": "CY",
    "CZ": "CZ",
    "DE": "DE",
    "DK": "DK",
    "EE": "EE",
    "EL": "GR",
    "FI": "FI",
    "FR": "FR",
    "HR": "HR",
    "HU": "HU",
    "IE": "IE",
    "IT": "IT",
    "LT": "LT",
    "LU": "LU",
    "LV": "LV",
    "MT": "MT",
    "NL": "NL",
    "PL": "PL",
    "PT": "PT",
    "RO": "RO",
    "SE": "SE",
    "SI": "SI",
    "SK": "SK",
}
_ALPHANUMERIC = re.compile(r"[^A-Za-z0-9]")


def _vat_country(compact: str) -> str | None:
    prefix = compact[:2]
    if prefix == NORTHERN_IRELAND_VAT_PREFIX:
        return "GB"
    return EU_VAT_PREFIXES.get(prefix)


def _id_otro(country: str, kind: str, number: str) -> str:
    return (
        f"<sum1:IDOtro>{_element('CodigoPais', country)}{_element('IDType', kind)}"
        f"{_element('ID', number[:ID_OTRO_MAX_LENGTH])}</sum1:IDOtro>"
    )


def _recipient_identity(tax_id: str, country: str, id_type: str) -> str:  # noqa: PLR0911
    """``NIF`` for a Spanish recipient, ``IDOtro`` for anyone else."""
    compact = _ALPHANUMERIC.sub("", tax_id).upper()
    country = country.strip().upper()
    declared = id_type.strip() if id_type.strip() in FOREIGN_ID_TYPES else ""
    without_es = (
        compact[2:] if compact.startswith("ES") and len(compact) == 11 else compact
    )
    if not country:
        if without_es != compact:
            return _element("NIF", without_es)
        iso = _vat_country(compact)
        if iso and len(compact) > 2:
            return _id_otro(iso, NIF_IVA, compact)
        return _element("NIF", tax_id)
    if country == "ES":
        return _element("NIF", without_es)
    if declared and declared != NIF_IVA:
        return _id_otro(country, declared, compact)
    prefix = next((vat for vat, iso in EU_VAT_PREFIXES.items() if iso == country), None)
    if (
        prefix is None
        and country == "GB"
        and compact.startswith(NORTHERN_IRELAND_VAT_PREFIX)
    ):
        prefix = NORTHERN_IRELAND_VAT_PREFIX
    if prefix is not None:
        return _id_otro(
            country,
            NIF_IVA,
            compact if compact.startswith(prefix) else f"{prefix}{compact}",
        )
    return _id_otro(country, declared or ID_IN_COUNTRY_OF_RESIDENCE, compact)


def _destinatarios(data: AltaData) -> str:
    if not data.recipient_tax_id.strip():
        return ""
    name = data.recipient_name or data.recipient_tax_id
    identity = _recipient_identity(
        data.recipient_tax_id, data.recipient_country, data.recipient_id_type
    )
    return (
        f"<sum1:Destinatarios><sum1:IDDestinatario>{_element('NombreRazon', name)}{identity}"
        "</sum1:IDDestinatario></sum1:Destinatarios>"
    )
