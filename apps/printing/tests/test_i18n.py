"""Every visible text of the printing app has its Spanish translation, compiled and current."""

import json
import re
from pathlib import Path

from django.apps import apps
from django.utils import translation
from django.utils.functional import Promise

from apps.printing import documents, models, queries, schemas, services
from apps.printing.tests.conftest import HOST, HUB_DB, RECEIPT, A
from base.tests.po import catalogue_key as source
from base.tests.po import (
    compiled_differences,
    config_texts,
    missing_from_catalogue,
    model_texts,
    module_texts,
    operation_titles,
    untranslated,
)

LOCALE = Path(apps.get_app_config("printing").path) / "locale" / "es" / "LC_MESSAGES"
TEMPLATE = Path(apps.get_app_config("printing").path) / "templates" / "printing" / "test_page.html"


def visible_texts() -> set[str]:
    """The English source of every lazy text the app shows: menu, store, admin, choices, messages and the titles
    of its schemas."""
    config = apps.get_app_config("printing")
    lazies = [*config_texts(config)]
    lazies += module_texts(queries, services, schemas, models, documents)
    lazies += [text for text in model_texts(config.get_models()) if isinstance(text, Promise)]
    lazies += [
        *models.Usage.labels,
        *models.Printer.Kind.labels,
        *models.Printer.Paper.labels,
        *models.Printer.PrintMode.labels,
        *models.Printer.GraphicCommand.labels,
        *models.Printer.Encoding.labels,
        *models.PrintJob.Kind.labels,
        *models.PrintJob.Format.labels,
        *models.PrintJob.Status.labels,
    ]
    with translation.override("en"):
        texts = {source(text) for text in lazies}
    texts |= set(re.findall(r'{% translate "([^"]+)" %}', TEMPLATE.read_text()))
    return texts | operation_titles("printing")


def test_every_entry_has_a_spanish_translation():
    assert untranslated(LOCALE / "django.po") == []


def test_every_visible_text_is_in_the_catalog():
    """Each text of Impresión by its whole key, context included: a ``pgettext_lazy`` that goes back to ``_()``, or
    whose context has a typo, is missing from the catalogue, and Spanish says it in English (hub#975)."""
    assert missing_from_catalogue(visible_texts(), LOCALE / "django.po", more_than=110, with_context=2) == set()


def test_the_compiled_catalog_is_current():
    assert compiled_differences(LOCALE) == {}


def test_spanish_texts():
    with translation.override("es"):
        assert str(apps.get_app_config("printing").verbose_name) == "Impresión"
        assert str(models.PrintJob.Status.FAILED.label) == "Fallido"
        assert str(models.PrintJob.Status.UNKNOWN.label) == "Desconocido"
        assert str(services.printers.PRINTER_EXISTS) == "Ya hay una impresora con ese nombre."
        assert str(services.printers.BAD_CODE_TABLE) == "La tabla de caracteres va de 0 a 255."
        assert str(models.Printer.PrintMode.GRAPHIC.label) == "Gráfico"


@HUB_DB
def test_an_error_message_follows_the_language_of_the_request(client, make_user):
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    response = client.post(
        "/api/printing/printers",
        json.dumps({"name": "Caja", "kind": "network", "address": "no es una ip", "usage": "receipt"}),
        content_type="application/json",
        HTTP_HOST=HOST,
        HTTP_ACCEPT_LANGUAGE="es",
    )
    assert response.status_code == 422
    assert response.json()["error"]["fields"] == {
        "address": "Escribe una IP o un nombre de red válidos (por ejemplo 192.168.1.100)."
    }


def test_a_printer_and_a_job_say_their_own_words_in_spanish():
    """A printer is «activa» and a job «Cancelado», «cancelado el»: printing's words, never the ones of an earlier
    app that says the same English (auth's «activo», appointment's «Cancelada» and «cancelada el»), as the admin
    shows them."""
    with translation.override("es"):
        said = {
            "is_active": str(models.Printer._meta.get_field("is_active").verbose_name),
            "cancelled_at": str(models.PrintJob._meta.get_field("cancelled_at").verbose_name),
            "cancelled": str(dict(models.PrintJob._meta.get_field("status").choices)["cancelled"]),
        }
    assert said == {"is_active": "activa", "cancelled_at": "cancelado el", "cancelled": "Cancelado"}


@HUB_DB
def test_a_job_cancelled_meanwhile_is_refused_in_printing_s_words(client, make_user):
    """Cancelling or sending back a job someone already cancelled says it is «cancelado» (a job), not appointment's
    «cancelada»: the queue's cancel window and its notice show the server's refusal as it came."""
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))

    def post(path: str, data: dict):
        return client.post(
            f"/api/printing/{path}",
            json.dumps(data),
            content_type="application/json",
            HTTP_HOST=HOST,
            HTTP_ACCEPT_LANGUAGE="es",
        )

    created = post("jobs", {"document_type": "receipt", "document": RECEIPT})
    assert created.status_code == 201
    job = {"job_id": created.json()["job"]["id"]}
    assert post("jobs/cancel", job).status_code == 200
    cancelled, retried = post("jobs/cancel", job), post("jobs/retry", job)
    assert (cancelled.status_code, retried.status_code) == (409, 409)
    assert cancelled.json()["error"]["message"] == (
        "Un trabajo que se está imprimiendo o ya se imprimió no se cancela; este está cancelado."
    )
    assert retried.json()["error"]["message"] == (
        "Solo vuelve a la cola un trabajo pendiente, fallido o desconocido, o uno enviado que no contestó; este está "
        "cancelado."
    )
