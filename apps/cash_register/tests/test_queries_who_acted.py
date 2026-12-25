"""Who did each thing of a shift, in what the drawer shows and prints: a person or an API key by their name, and what no
person did (an order paid online, an automation, a recovery from a copy) as done by the platform."""

import base64
import csv
import dataclasses
import io
import json

import pytest
from django.utils import translation

from apps.cash_register.models import Movement, Session
from apps.printing.models import PrintJob
from apps.sale.models.sales import Sale
from base.tests.actors import RUN, who_did_it

from .conftest import HUB_DB, charge, ctx_for, open_session, run, void

pytestmark = HUB_DB


def as_actor(caller):
    return dataclasses.replace(ctx_for(), actor=caller)


def movements(session) -> list[tuple[str, str, bool]]:
    page = run("cash_register.movement.list", {"session_id": str(session.id), "sort": "type", "dir": "asc"})
    return [(row.type, row.created_by, row.by_platform) for row in page.rows]


@pytest.mark.parametrize("caller, who, by_platform", who_did_it("Marta Ruiz", "Marta Ruiz"))
def test_a_movement_and_a_count_say_whether_a_person_or_the_platform_did_it(caller, who, by_platform, db):
    session = open_session(10000)
    run("cash_register.movement.add", {"type": "in", "amount": 500, "description": "Change"}, as_actor(caller))
    run("cash_register.count.add", {"total": 500}, as_actor(caller))

    counts = run("cash_register.count.list", {"session_id": str(session.id)}).rows
    assert movements(session) == [("in", who, by_platform)]
    assert (counts[0].counted_by, counts[0].by_platform) == (who, by_platform)


@pytest.mark.parametrize("caller, who, by_platform", who_did_it("Marta Ruiz", "Marta Ruiz"))
def test_the_sale_lines_say_it_while_the_shift_is_open_and_once_it_closed(coffee, caller, who, by_platform):
    session = open_session(10000)
    void(charge())
    Sale.objects.update(created_by=who, voided_by=who)

    said = [("sale", who, by_platform), ("void", who, by_platform)]
    assert movements(session) == said
    run("cash_register.session.close", {"session_id": str(session.id), "closing_balance": 10000})
    assert Movement.objects.filter(session_id=session.id).count() == 2  # Copied by the close.
    assert movements(session) == said


@pytest.mark.parametrize("language, platform", [("en", "Done by the platform"), ("es", "Lo hizo la plataforma")])
def test_the_file_of_a_list_says_it_as_its_table_does(language, platform, db):
    session = open_session(0)
    for name in ("Marta Ruiz", "system", f"flow_run:{RUN}"):
        run("cash_register.movement.add", {"type": "in", "amount": 100, "description": "Change"}, as_actor(name))
    asked = {
        "operation": "cash_register.movement.list",
        "format": "csv",
        "columns": json.dumps([{"key": "created_by", "label": "Who"}]),
        "params": json.dumps({"session_id": str(session.id), "sort": "created_at", "dir": "asc"}),
    }

    with translation.override(language):
        file = run("base.list.export", asked, ctx_for(language=language))

    rows = csv.reader(io.StringIO(base64.b64decode(file.content_base64).decode("utf-8-sig")))
    assert [cell for cell, in rows] == ["Who", "Marta Ruiz", platform, platform]


def test_who_opened_and_closed_the_shift_says_it_and_one_still_open_was_closed_by_nobody(db):
    automation = as_actor(f"flow_run:{RUN}")
    session = run("cash_register.session.open", {"opening_balance": 0}, automation)
    assert (session.opened_by_platform, session.closed_by_platform) == (True, False)
    assert run("cash_register.session.closing_summary", {"closing_balance": 0}).opened_by_platform

    run("cash_register.session.close", {"session_id": str(session.id), "closing_balance": 0}, automation)
    for read in (
        run("cash_register.session.get", {"session_id": str(session.id)}),
        *run("cash_register.session.list").rows,
    ):
        assert (read.opened_by_platform, read.closed_by_platform) == (True, True)


def test_a_shift_a_person_runs_is_nobody_elses(db):
    session = open_session(0)
    closed = run("cash_register.session.close", {"session_id": str(session.id), "closing_balance": 0})
    assert (closed.opened_by_platform, closed.closed_by_platform) == (False, False)


@pytest.mark.parametrize("report, language, cashier", [
    ("x", "en", "Done by the platform"),
    ("x", "es", "Lo hizo la plataforma"),
    ("z", "es", "Lo hizo la plataforma"),
])
def test_the_printed_report_never_carries_the_mark_of_the_platform(coffee, till, report, language, cashier):
    session = open_session(10000)
    if report == "z":
        run("cash_register.session.close", {"session_id": str(session.id), "closing_balance": 10000})
    Session.objects.update(opened_by="system", closed_by="system" if report == "z" else "")

    printed = run("cash_register.session.print", {"session_id": str(session.id)}, ctx_for(language=language))

    assert printed.report == report
    assert PrintJob.objects.get(pk=printed.job_id).document["cashier"] == cashier
