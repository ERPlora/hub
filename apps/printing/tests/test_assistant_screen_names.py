"""The state of a printer, and of the device that prints the receipts, reach the assistant by the names the screens give
them: asked «¿En qué estado está la impresora QA Barra?», it answered «en espera (waiting)», where the list of printers
says «Esperando»."""

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import get

PRINTER_READS = ("printing.printer.get", "printing.printer.list", "printing.printer.status", "printing.printer.create")
ON_THE_LIST = {
    "es": {"ready": "Lista", "waiting": "Esperando", "failing": "Con errores", "inactive": "Inactiva"},
    "en": {"ready": "Ready", "waiting": "Waiting", "failing": "With errors", "inactive": "Inactive"},
}
ON_THE_CARD = {
    "es": {"ok": "Impresora lista", "no_signal": "Impresora sin conectar", "not_configured": "Impresora sin configurar"},
    "en": {"ok": "Printer ready", "no_signal": "Printer not connected", "not_configured": "Printer not set up"},
}


def named(operation: str, codes, language: str) -> dict[str, str | None]:
    with translation.override(language):
        return {code: shared.screen_name(get(operation), "state", None, code) for code in codes}


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("operation", PRINTER_READS)
def test_a_printers_state_reaches_the_assistant_as_the_list_of_printers_says_it(operation, language):
    assert named(operation, ON_THE_LIST[language], language) == ON_THE_LIST[language]


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_state_of_the_device_that_prints_the_receipts_reaches_it_as_its_card_on_the_home_says_it(language):
    assert named("printing.device.health", ON_THE_CARD[language], language) == ON_THE_CARD[language]
