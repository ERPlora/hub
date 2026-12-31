"""Why a record waits, said in the reader's words (VERIFACTU-F17): never the gateway's English message, its code or a
technical error put inside the sentence. What the AEAT itself answers stays as it wrote it."""

import pytest
from django.utils import translation

from apps.verifactu.models.records import wait_reason_text

#: Every refusal of ERPlora's gateway its contract names (404, 409, 413 and 422).
GATEWAY_CODES = (
    "hub_unknown",
    "nif_mismatch",
    "representation_not_approved",
    "no_seal",
    "no_certificate",
    "certificate_invalid",
    "environment_not_allowed",
    "payload_too_large",
    "invalid_payload",
)
ENGLISH = "Only ERPlora's own hub presents in ERPlora's name."
UNREACHABLE = "The gateway could not be reached: [Errno 61] Connection refused."


def _spanish(code: str, detail: str = "") -> str:
    with translation.override("es"):
        return wait_reason_text(code, detail)


@pytest.mark.parametrize("code", GATEWAY_CODES)
def test_each_refusal_of_the_gateway_has_its_own_sentence(code):
    said = _spanish("refused", f"{code}: {ENGLISH}")
    assert ENGLISH not in said
    assert code not in said
    assert said != _spanish("refused", f"never_heard_of: {ENGLISH}")


def test_the_refusals_of_the_gateway_are_told_apart():
    said = {_spanish("refused", f"{code}: {ENGLISH}") for code in GATEWAY_CODES}
    assert len(said) == len(GATEWAY_CODES)


@pytest.mark.parametrize(
    "detail",
    [f"never_heard_of: {ENGLISH}", "ERPlora has no usable seal to present with.", ""],
    ids=["unknown_code", "no_code", "empty"],
)
def test_an_unknown_refusal_of_the_gateway_is_a_general_sentence(detail):
    said = _spanish("refused", detail)
    assert "never_heard_of" not in said
    assert ENGLISH not in said
    assert "ERPlora has no usable seal" not in said
    assert "()" not in said
    assert said.startswith("la pasarela de ERPlora no ha podido presentarlo")


def test_a_gateway_that_cannot_be_reached_is_said_without_the_technical_error():
    said = _spanish("unreachable", UNREACHABLE)
    assert "Errno" not in said
    assert "gateway could not be reached" not in said
    assert said == _spanish("unreachable", "The gateway answered HTTP 503: Busy.")


def test_a_record_that_fails_the_schema_is_said_without_the_schema_error():
    said = _spanish("xml_invalid", "/RegFactuSistemaFacturacion/RegistroAlta/Huella: value doesn't match")
    assert "Huella" not in said
    assert "doesn't match" not in said


def test_what_the_aeat_answered_stays_in_its_own_words():
    words = "4102: El XML no cumple el esquema."
    assert words in _spanish("aeat_fault", words)
