"""An event of the audit trail reads in the reader's language, also when its key or its count is missing."""


import pytest

from apps.verifactu.models.audit import Event
from apps.verifactu.tests.conftest import HUB_DB

pytestmark = HUB_DB


def test_an_event_composes_its_message_in_the_readers_language():
    event = Event.objects.create(
        kind=Event.Kind.CHAIN_BROKEN,
        severity=Event.Severity.CRITICAL,
        message_key="chain_broken",
        params={"first_invalid_sequence": 7, "issuer_nif": "B12345674"},
    )
    from django.utils import translation

    with translation.override("en"):
        assert event.message() == "Fingerprint chain BROKEN at sequence 7 (B12345674)."
    with translation.override("es"):
        assert (
            event.message() == "Cadena de huellas ROTA en la secuencia 7 (B12345674)."
        )


def test_an_event_whose_key_is_unknown_still_reads():
    event = Event(
        kind=Event.Kind.CONFIG_CHANGED,
        severity=Event.Severity.INFO,
        message_key="nope",
        params={},
    )
    assert event.message() == "nope"


def test_an_event_of_a_certificate_that_stopped_counting_still_reads():
    # Nothing writes this event any more, but the trail keeps the ones written while the Hub checked the issuer.
    event = Event(
        kind=Event.Kind.CONFIG_CHANGED,
        severity=Event.Severity.WARNING,
        message_key="certificate_refused",
        params={"holder": "ACME SL", "holder_tax_id": "B12345674", "expires_on": "2027-01-01"},
    )
    from django.utils import translation

    with translation.override("es"):
        assert event.message() == (
            "El certificado propio de ACME SL (B12345674) ya no vale: no lo ha emitido una entidad que reconozca la "
            "AEAT. Sube uno válido."
        )


NIF = {"issuer_nif": "B12345674"}
WHY = {"reason": "unreachable", "detail": "", "at": ""}
ACCEPTED = {"environment": "testing", "csv": "A-86MZ448LPLEBV7"}
RECOVERED = {**NIF, "invoice_number": "T-0007"}


@pytest.mark.parametrize(
    ("key", "params", "language", "said"),
    [
        ("deferred", {"count": 1, **WHY}, "en", "Not sent to the AEAT yet (1 record): "),
        ("deferred", {"count": 2, **WHY}, "en", "Not sent to the AEAT yet (2 records): "),
        ("deferred", {"count": 1, **WHY}, "es", "Aún no se ha enviado a la AEAT (1 registro): "),
        ("deferred", {"count": 2, **WHY}, "es", "Aún no se han enviado a la AEAT (2 registros): "),
        ("accepted", {"count": 1, **ACCEPTED}, "en", "AEAT (Testing (AEAT test)): 1 record accepted, CSV A-86MZ448LPLEBV7."),
        ("accepted", {"count": 2, **ACCEPTED}, "en", "AEAT (Testing (AEAT test)): 2 records accepted, CSV A-86MZ448LPLEBV7."),
        ("accepted", {"count": 1, **ACCEPTED}, "es", "AEAT (Pruebas (AEAT de pruebas)): 1 registro aceptado, CSV A-86MZ448LPLEBV7."),
        ("accepted", {"count": 2, **ACCEPTED}, "es", "AEAT (Pruebas (AEAT de pruebas)): 2 registros aceptados, CSV A-86MZ448LPLEBV7."),
        (
            "chain_valid",
            {"total": 1, **NIF},
            "en",
            "Fingerprint chain intact: 1 record with its SHA-256 chaining verified (B12345674). Amounts are not re-audited.",
        ),
        (
            "chain_valid",
            {"total": 2, **NIF},
            "en",
            "Fingerprint chain intact: 2 records with their SHA-256 chaining verified (B12345674). Amounts are not "
            "re-audited.",
        ),
        (
            "chain_valid",
            {"total": 1, **NIF},
            "es",
            "Cadena de huellas íntegra: 1 registro con su encadenado SHA-256 verificado (B12345674). No se re-auditan los "
            "importes.",
        ),
        (
            "chain_valid",
            {"total": 2, **NIF},
            "es",
            "Cadena de huellas íntegra: 2 registros con su encadenado SHA-256 verificado (B12345674). No se re-auditan "
            "los importes.",
        ),
        ("aeat_queried", {"count": 1, **NIF}, "en", "AEAT query: 1 record retrieved for B12345674."),
        ("aeat_queried", {"count": 2, **NIF}, "en", "AEAT query: 2 records retrieved for B12345674."),
        ("aeat_queried", {"count": 1, **NIF}, "es", "Consulta a la AEAT: 1 registro recuperado para B12345674."),
        ("aeat_queried", {"count": 2, **NIF}, "es", "Consulta a la AEAT: 2 registros recuperados para B12345674."),
        (
            "chain_recovered_from_aeat",
            {"found": 1, **RECOVERED},
            "en",
            "Chain recovered from the AEAT for B12345674: it continues after invoice T-0007 (1 record found).",
        ),
        (
            "chain_recovered_from_aeat",
            {"found": 2, **RECOVERED},
            "en",
            "Chain recovered from the AEAT for B12345674: it continues after invoice T-0007 (2 records found).",
        ),
        (
            "chain_recovered_from_aeat",
            {"found": 1, **RECOVERED},
            "es",
            "Cadena recuperada desde la AEAT para B12345674: continúa tras la factura T-0007 (1 registro encontrado).",
        ),
        (
            "chain_recovered_from_aeat",
            {"found": 2, **RECOVERED},
            "es",
            "Cadena recuperada desde la AEAT para B12345674: continúa tras la factura T-0007 (2 registros encontrados).",
        ),
    ],
)
def test_an_event_says_one_record_in_the_singular_and_several_in_the_plural(key, params, language, said):
    # hub#1275: the audit trail said «record(s)» whatever the number; the sentence is composed when it is read, so the
    # events already kept say it right too.
    from django.utils import translation

    event = Event(kind=Event.Kind.QUEUE_PROCESSED, message_key=key, params=params)
    with translation.override(language):
        assert event.message().startswith(said)


def test_an_event_whose_count_is_missing_still_reads():
    # The number picks the singular or the plural: without it the sentence cannot be chosen, and it reads as its key,
    # as an unknown one does, never as an empty line.
    event = Event(kind=Event.Kind.ACCEPTED, message_key="accepted", params={"csv": "X"})
    assert event.message() == "accepted"
