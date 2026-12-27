"""«Download» of «Your automations» (``base.list.export`` of ``flow.flow.list``): each automation with its last run
and its state in the words of its row, «Unfinished» for one that is on without the permissions it asks for."""

import base64
import csv
import datetime as dt
import io
import json
import re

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


def plain(text: str) -> str:
    """Babel writes a narrow no-break space where a person reads a plain one."""
    return re.sub(r"\s", " ", text)


def downloaded(params: dict, columns: list[dict] = COLUMNS) -> list[list[str]]:
    op = get("base.list.export")
    asked = {
        "operation": "flow.flow.list",
        "format": "csv",
        "title": "Automatizaciones",
        "columns": json.dumps(columns),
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


def test_each_automation_comes_down_with_when_it_starts_in_the_words_its_row_says_under_its_name():
    """«Starts» in the file, as the list says it under the name; the one-time moment at the business's hour (hub#4939)."""
    from apps.flow.models import Flow

    make_flow("Bienvenida")
    make_flow("Cierre", trigger_kind=Flow.Trigger.SCHEDULE, trigger_event="", schedule={"every": "week", "weekday": 4, "time": "18:00"})
    make_flow("Aviso", trigger_kind=Flow.Trigger.AT, trigger_event="", run_at=dt.datetime(2026, 11, 2, 9, 0, tzinfo=dt.UTC))
    make_flow("A mano", trigger_kind=Flow.Trigger.MANUAL, trigger_event="")
    header, *rows = downloaded({"sort": "name"}, [{"key": "name", "label": "Nombre"}, {"key": "trigger_label", "label": "Arranca"}])
    assert header == ["Nombre", "Arranca"]
    assert [[name, plain(said)] for name, said in rows] == [
        ["A mano", "Solo cuando pulses Ejecutar"],
        ["Aviso", "Una vez, el 2 nov 2026, 10:00"],
        ["Bienvenida", "Cuando se crea una ficha de cliente"],
        ["Cierre", "Todos los viernes a las 18:00"],
    ]
