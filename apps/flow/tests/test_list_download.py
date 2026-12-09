"""«Download» of «Your automations» (``base.list.export`` of ``flow.flow.list``): each automation with its last run
and its state in the words of its row, «Unfinished» for one that is on without the permissions it asks for."""

import base64
import csv
import io
import json

import pytest
from django.utils import translation
from live.operations import get

from apps.flow.models import FlowRun

from .conftest import HUB_DB, ctx_for, make_flow, make_run

pytestmark = HUB_DB

COLUMNS = [
    {"key": "name", "label": "Nombre"},
    {"key": "last_run.started_at", "label": "Última vez"},
    {
        "key": "state",
        "label": "Estado",
        "options": {"active": "Activa", "paused": "En pausa", "unfinished": "Sin terminar"},
    },
]


def downloaded(params: dict) -> list[list[str]]:
    op = get("base.list.export")
    asked = {
        "operation": "flow.flow.list",
        "format": "csv",
        "title": "Automatizaciones",
        "columns": json.dumps(COLUMNS),
        "params": json.dumps(params),
    }
    with translation.override("es"):
        answer = op(ctx_for(language="es"), op.input.model_validate(asked))
    return list(csv.reader(io.StringIO(base64.b64decode(answer.content_base64).decode("utf-8-sig"))))


@pytest.mark.parametrize("enabled", [True, False])
def test_the_automations_come_down_with_their_state_in_the_words_of_their_row(enabled):
    make_flow("Bienvenida")
    make_flow("Repaso semanal", enabled=False)
    make_flow("A medias", grants=[], enabled=enabled)
    header, *rows = downloaded({"sort": "name"})
    assert header == ["Nombre", "Última vez", "Estado"]
    assert rows == [
        ["A medias", "", "Sin terminar" if enabled else "En pausa"],
        ["Bienvenida", "", "Activa"],
        ["Repaso semanal", "", "En pausa"],
    ]


def test_the_last_run_comes_down_as_when_it_started_and_the_search_keeps_what_the_list_keeps():
    make_run(make_flow("Bienvenida"), status=FlowRun.Status.FAILED)
    make_flow("Repaso semanal")
    header, *rows = downloaded({"search": "bienv"})
    assert [row[0] for row in rows] == ["Bienvenida"]
    assert rows[0][1].startswith("20")
