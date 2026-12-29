"""Which report of a session is printed reaches the assistant's model as the session's screen says it, «Informe parcial
(X)» or «Cierre de caja (Z)», never by the letter alone."""

import json
from pathlib import Path

import pytest
from django.apps import apps

from base.tests.screen_read import read_as

LOCALE = Path(apps.get_app_config("cash_register").path) / "frontend" / "locale"


@pytest.mark.parametrize("language", ["es", "en"])
@pytest.mark.parametrize("report", ["x", "z"])
def test_the_printed_report_reaches_the_model_as_the_session_says_it(report, language):
    said = json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["cash_register"]["report"]
    assert read_as("cash_register.session.print", {"report": report}, language) == {"report": said[report]}
