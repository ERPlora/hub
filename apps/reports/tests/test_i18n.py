"""Every visible text of Reports has its Spanish translation, compiled and current."""

import uuid
from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.reports import queries, runner, schemas, sources
from apps.reports.models import Block, Report
from apps.reports.services import reports, runs
from base.tests.po import compiled_differences, config_texts, missing_from_catalogue, model_texts, untranslated

from .conftest import HOST, HUB_DB

LOCALE = Path(apps.get_app_config("reports").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows (store, admin, choices, error messages)."""
    config = apps.get_app_config("reports")
    lazies = [
        *config_texts(config),
        queries.REPORT_NOT_FOUND,
        queries.BLOCK_NOT_FOUND,
        schemas.NOT_A_FILTER,
        schemas.ITS_OWN_ORDER,
        schemas.PERIOD_DAYS,
        sources.TOO_LARGE,
        sources.FORBIDDEN,
        sources.UNAVAILABLE,
        runs.UNAVAILABLE,
        runs.TOO_LARGE,
        runs.CHANGED,
        reports.COPY,
        *(source.label for source in sources.SOURCES.values()),
    ]
    lazies += model_texts((Report, Block))
    lazies += [*Report.Period.labels, *Block.Status.labels, *Block.Chart.labels]
    with translation.override("en"):
        return {str(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=40, with_context=0) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with translation.override("es"):
        assert str(apps.get_app_config("reports").verbose_name) == "Informes"
        assert str(sources.FORBIDDEN) % {"source": str(sources.SOURCES["sales"].label)} == (
            "No puedes ver las ventas: pide ese permiso a quien lleva el negocio."
        )
        assert str(sources.TOO_LARGE) % {"source": str(sources.SOURCES["cash_sessions"].label)} == (
            "Hay demasiados datos en las sesiones de caja para calcularlos de una vez: acorta el periodo o filtra más."
        )
        assert str(reports.COPY) % {"title": "Noviembre"} == "Noviembre (copia)"
        assert str(Report.Period.LAST_MONTH.label) == "El mes pasado"
        assert str(runs.UNAVAILABLE) == "No se ha podido calcular ahora: inténtalo de nuevo en un momento."


def test_the_runner_says_nothing_to_the_person():
    """Its failures are the Hub's own words (``runs.UNAVAILABLE``): nothing of AWS reaches a screen."""
    assert not [name for name, value in vars(runner).items() if name.isupper() and hasattr(value, "_proxy____args")]


@HUB_DB
def test_an_error_message_follows_the_language_of_the_request(client, make_user):
    client.force_login(make_user("boss", role="hub_admin"))
    response = client.get(
        "/api/reports/reports/detail", {"id": str(uuid.uuid7())}, HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE="es"
    )
    assert (response.status_code, response.json()["error"]["message"]) == (404, "Este informe ya no existe.")
