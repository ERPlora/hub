"""In English the customer's proof of purchase is a «receipt», as the till's button that chooses it says; a «ticket» is
the kitchen's. In Spanish it is always a «tique»."""

import json
import re

import pytest
from django.test import Client
from django.utils import translation

from apps.invoice.queries import manual_figures, public, rectifying
from apps.invoice.services import substitution
from apps.invoice.tests.conftest import HUB_DB
from apps.invoice.tests.test_i18n import visible_texts
from base.tenancy.tests.business import HOST, A

#: The name every business's till series is saved with: data, not a text of the screen.
SAVED_SERIES_NAME = "POS tickets"


def test_no_text_of_the_server_calls_the_receipt_a_ticket():
    said = {str(text) for text in visible_texts() if re.search(r"\btickets?\b", str(text), re.IGNORECASE)}
    assert {text for text in said if SAVED_SERIES_NAME not in text} == set()
    assert said, "the search finds the name of the series"


@pytest.mark.parametrize(
    ("text", "english", "spanish"),
    [
        (
            manual_figures.SERIES_NOT_ISSUABLE,
            "A manual invoice is numbered in an invoice (F1) or receipt (F2) series.",
            "Una factura manual se numera en una serie de facturas (F1) o de tiques (F2).",
        ),
        (
            manual_figures.TICKET_OVER_LIMIT,
            "Above %(limit)s a receipt cannot be issued: issue an invoice (F1) with the customer's details.",
            "Por encima de %(limit)s no se puede emitir un tique: emite una factura (F1) con los datos del cliente.",
        ),
        (
            manual_figures.WITHHOLDING_ON_TICKET,
            "A receipt carries no IRPF withholding: issue an invoice (F1) with the customer's details.",
            "Un tique no lleva retención de IRPF: emite una factura (F1) con los datos del cliente.",
        ),
        (
            rectifying.SUBSTITUTED,
            "This receipt was already replaced by a full invoice: rectify the full invoice.",
            "Este tique ya se sustituyó por una factura completa: rectifica la factura completa.",
        ),
        (
            public.CODE_NOT_FOUND,
            "This code opens no receipt. Check it or ask for the invoice at the business.",
            "Este código no abre ningún tique. Revísalo o pide la factura en el establecimiento.",
        ),
        (
            public.TICKET_PENDING,
            "Your receipt is still being registered. Try again in a few minutes.",
            "Tu tique aún se está registrando. Prueba otra vez en unos minutos.",
        ),
        (
            substitution.NOT_A_TICKET,
            "Only a receipt (simplified invoice) can be replaced by a full invoice.",
            "Solo un tique (factura simplificada) se puede sustituir por una factura completa.",
        ),
        (
            substitution.TICKET_CANCELLED,
            "This receipt is cancelled: it can no longer be replaced by a full invoice.",
            "Este tique está cancelado: ya no se puede sustituir por una factura completa.",
        ),
        (
            substitution.TICKET_RECTIFIED,
            "This receipt already has rectifying invoices: it can no longer be replaced by a full invoice.",
            "Este tique ya tiene rectificativas: ya no se puede sustituir por una factura completa.",
        ),
    ],
)
def test_a_refusal_names_the_receipt(text, english, spanish):
    with translation.override("en"):
        assert str(text) == english
    with translation.override("es"):
        assert str(text) == spanish


@HUB_DB
@pytest.mark.usefixtures("spa_manifest", "hub_a", "issuer")
@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("en", "This code opens no receipt. Check it or ask for the invoice at the business."),
        ("es", "Este código no abre ningún tique. Revísalo o pide la factura en el establecimiento."),
    ],
)
def test_the_public_page_says_a_wrong_code_opens_no_receipt(language, said):
    response = Client().post(
        f"/p/{A.key}/api/invoice.public.ticket",
        json.dumps({"code": "20200101-0001-K7Q2M9XD3FPA"}),
        content_type="application/json",
        HTTP_HOST=HOST,
        HTTP_ACCEPT_LANGUAGE=language,
    )
    assert response.status_code == 404
    assert response.json()["error"]["message"] == said
