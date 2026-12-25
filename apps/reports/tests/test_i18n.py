"""Every visible text of Reports has its Spanish translation, compiled and current."""

import json
import re
import uuid
from pathlib import Path

from django.apps import apps
from django.utils import translation

from apps.reports import excel, exporting, periods, queries, runner, schemas, sources
from apps.reports.models import Block, Report
from apps.reports.services import reports, runs
from base.tests.po import catalogue_key, compiled_differences, config_texts, missing_from_catalogue, model_texts
from base.tests.po import module_texts
from base.tests.po import untranslated

from .conftest import HOST, HUB_DB

LOCALE = Path(apps.get_app_config("reports").path) / "locale" / "es" / "LC_MESSAGES"


def visible_texts() -> set:
    """The English source of every lazy text the app shows (store, admin, choices, error messages)."""
    config = apps.get_app_config("reports")
    lazies = [
        *config_texts(config),
        *module_texts(queries, schemas, sources, runs, reports, exporting, excel, periods),
        *(source.label for source in sources.SOURCES.values()),
        *(source.name for source in sources.SOURCES.values()),
    ]
    lazies += model_texts((Report, Block))
    lazies += [*Report.Period.labels, *Block.Status.labels, *Block.Chart.labels]
    with translation.override("en"):
        return {catalogue_key(text) for text in lazies}


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=40, with_context=1) == set()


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
        assert str(reports.COPY) % {"title": "Noviembre"} == "Copia de Noviembre"
        assert [str(source.name) for source in sources.SOURCES.values()] == [
            "Ventas", "Líneas de venta", "Productos", "Clientes", "Facturas", "Sesiones de caja"
        ]
        assert str(Report.Period.LAST_MONTH.label) == "Mes pasado"
        assert str(runs.UNAVAILABLE) == "No se ha podido calcular ahora: inténtalo de nuevo en un momento."
        assert str(exporting.UNTITLED) == "Informe sin nombre"
        assert str(queries.NO_TABLE) == "Este bloque no tiene una tabla que descargar."


def test_the_runner_says_nothing_to_the_person():
    """Its failures are the Hub's own words (``runs.UNAVAILABLE``): nothing of AWS reaches a screen."""
    assert module_texts(runner) == []


@HUB_DB
def test_an_error_message_follows_the_language_of_the_request(client, make_user):
    client.force_login(make_user("boss", role="hub_admin"))
    response = client.get(
        "/api/reports/reports/detail", {"id": str(uuid.uuid7())}, HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE="es"
    )
    assert (response.status_code, response.json()["error"]["message"]) == (404, "Este informe ya no existe.")


# Plain words: who uses Reports does not know what Python is

#: Words of how a block is calculated inside, which no text a person reads says, in English or in Spanish.
TECHNICAL = re.compile(
    r"\b(python|pandas|code|código|script|traceback|stdout|function|función|server|servidor|librar\w*|librer\w*|isolated|aislad\w*)\b",
    re.I,
)
FRONTEND = Path(apps.get_app_config("reports").path) / "frontend" / "locale"


def leaves(tree) -> list[str]:
    if isinstance(tree, dict):
        return [text for value in tree.values() for text in leaves(value)]
    return [tree] if isinstance(tree, str) else []


def screen_texts() -> list[str]:
    """Every text a person reads of Reports, in English and in Spanish: its screens', and the server's (the app's own
    words, the messages of a block and of its data, the exported files')."""
    config = apps.get_app_config("reports")
    lazies = [*config_texts(config), *module_texts(queries, schemas, sources, runs, reports, exporting, excel)]
    lazies += [*config.permissions.values()] if isinstance(getattr(config, "permissions", None), dict) else []
    texts = [text for language in ("en", "es") for text in leaves(json.loads((FRONTEND / f"{language}.json").read_text()))]
    for language in ("en", "es"):
        with translation.override(language):
            texts += [str(text) for text in lazies]
    return texts


def test_no_text_a_person_reads_speaks_of_code():
    assert [text for text in screen_texts() if TECHNICAL.search(text)] == []
