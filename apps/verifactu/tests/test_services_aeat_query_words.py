"""Asking the AEAT for its records (VERIFACTU-F35) when the answer does not come back: the person reads why in their
own language, never the gateway's English or a technical error."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.verifactu import gateway
from apps.verifactu.tests.conftest import HUB_DB, run

pytestmark = HUB_DB

ASK = {"issuer_nif": "B27593136", "year": 2026, "month": 8}


def _refusal_in_spanish(gateway_answers, reply: gateway.Reply) -> str:
    gateway_answers.set(reply)
    with translation.override("es"), pytest.raises(Conflict) as refused:
        run("verifactu.aeat.query", ASK)
    assert refused.value.code == "verifactu.aeat_unreachable"
    return refused.value.message


def test_a_gateway_that_cannot_be_reached_is_said_without_the_technical_error(issuer, gateway_answers):
    error = "The gateway could not be reached: [Errno 61] Connection refused."
    said = _refusal_in_spanish(gateway_answers, gateway.Reply(kind=gateway.UNREACHABLE, message=error))
    assert said == "No se ha podido consultar a la AEAT: no se ha podido contactar con la pasarela o con la AEAT"


def test_a_refusal_of_the_gateway_is_said_with_its_own_sentence(issuer, gateway_answers):
    english = "Only ERPlora's own hub presents in ERPlora's name."
    reply = gateway.Reply(kind=gateway.REFUSED, code="nif_mismatch", message=english)
    said = _refusal_in_spanish(gateway_answers, reply)
    assert english not in said
    assert "nif_mismatch" not in said
    assert said.startswith("No se ha podido consultar a la AEAT: el NIF del registro no es")


def test_an_answer_that_cannot_be_read_is_said_in_the_readers_words(issuer, gateway_answers):
    reply = gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body="<html>Mantenimiento</html")
    said = _refusal_in_spanish(gateway_answers, reply)
    assert "not XML" not in said
    assert said == "No se ha podido consultar a la AEAT: su respuesta no se ha podido leer"
