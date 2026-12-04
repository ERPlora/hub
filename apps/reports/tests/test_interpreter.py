"""A calculation runs in a session of its own of the isolated environment (AgentCore's code interpreter): the Hub opens
it, writes the block's code, its sources and the business's today, runs the code for a minute at most, reads the pieces
back and closes the session, whether all went well or not. The sources are refused before any session above 100,000
rows or 20 MB each, and without the environment's interpreter set nothing is calculated.

Against the double of AgentCore (``conftest.agentcore``): no test reaches AWS.
"""

import datetime as dt
import json
import logging
import os
from decimal import Decimal

import pytest
from botocore.exceptions import ClientError, EventStreamError, ReadTimeoutError
from django.utils import translation
from urllib3.exceptions import ProtocolError
from urllib3.exceptions import ReadTimeoutError as StreamReadTimeoutError

from apps.reports import interpreter
from apps.reports.interpreter import Calculation

#: The real factory, before the fixture puts the double in its place.
REAL_CLIENT = interpreter.agentcore_client
SALES = [{"day": dt.date(2026, 12, 1), "total": Decimal("10.50")}, {"day": dt.date(2026, 12, 2), "total": Decimal("4")}]
SUMS = (
    "total = sum(float(row['total']) for row in report.rows('sales'))\n"
    "report.number('Sales', total, format='money')\n"
)
CALLS = ["StartCodeInterpreterSession", "writeFiles", "executeCode", "readFiles", "StopCodeInterpreterSession"]


def calculation(code: str = SUMS, sources=None) -> Calculation:
    sources = {"sales": SALES} if sources is None else sources
    return Calculation(code=code, sources=sources, today=dt.date(2026, 12, 4), timezone="Atlantic/Canary")


def timed_out() -> ReadTimeoutError:
    return ReadTimeoutError(endpoint_url="https://bedrock-agentcore.eu-west-1.amazonaws.com")


def refused(code: str = "ThrottlingException") -> ClientError:
    return ClientError({"Error": {"Code": code, "Message": "Rate exceeded"}}, "InvokeCodeInterpreter")


def test_the_workbooks_limits():
    assert interpreter.CALCULATION_SECONDS == 60
    assert (interpreter.MAX_ROWS, interpreter.MAX_SOURCE_BYTES) == (100_000, 20 * 1024 * 1024)
    assert interpreter.CALCULATION_SECONDS < interpreter.SESSION_SECONDS <= 120


def test_a_calculation_opens_a_session_writes_runs_reads_and_closes_it(agentcore):
    outcome = interpreter.run(calculation())

    assert outcome.error is None
    assert [(piece.kind, piece.label, piece.value, piece.format) for piece in outcome.pieces] == [
        ("number", "Sales", 14.5, "money"),
    ]
    assert agentcore.names == CALLS
    start = agentcore.calls[0][1]
    assert start == {"codeInterpreterIdentifier": agentcore.interpreter_id, "sessionTimeoutSeconds": 120}
    assert len(agentcore.sessions) == 1 and agentcore.open_sessions == set()


def test_it_writes_the_code_the_helper_today_and_each_source_as_json(agentcore):
    interpreter.run(calculation(sources={"sales": SALES, "customers": [{"name": "Ana"}]}))

    folder = next(iter(agentcore.sessions.values()))
    assert (folder / "block.py").read_text() == SUMS
    assert (folder / "report.py").read_text() == (interpreter.SANDBOX / "report.py").read_text()
    assert json.loads((folder / "context.json").read_text()) == {"today": "2026-12-04", "timezone": "Atlantic/Canary"}
    assert json.loads((folder / "source-sales.json").read_text()) == [
        {"day": "2026-12-01", "total": "10.50"}, {"day": "2026-12-02", "total": "4"},
    ]  # fmt: skip
    assert json.loads((folder / "source-customers.json").read_text()) == [{"name": "Ana"}]
    written = agentcore.calls[1][1]["arguments"]["content"]
    assert {block["path"] for block in written if "blob" in block} == {"source-sales.json", "source-customers.json"}


def test_the_code_reads_today_and_the_time_zone_of_the_business():
    code = "report.sentence(f'{report.today():%Y-%m-%d} {report.timezone().key}')\n"

    assert interpreter.run(calculation(code)).pieces[0].text == "2026-12-04 Atlantic/Canary"


def test_each_calculation_has_a_new_session_that_sees_nothing_of_another(agentcore):
    interpreter.run(calculation("open('left.txt', 'w').write('secret')\n"))
    second = interpreter.run(calculation("import os\nreport.sentence(str(os.path.exists('left.txt')))\n"))

    assert second.pieces[0].text == "False"
    started = [params for operation, params in agentcore.calls if operation == "StartCodeInterpreterSession"]
    assert len(started) == 2 and len(agentcore.sessions) == 2 and agentcore.open_sessions == set()
    assert len({params["sessionId"] for _, params in agentcore.calls if "sessionId" in params}) == 2


def test_what_the_code_raised_comes_back_as_its_error_and_the_session_is_closed(agentcore):
    outcome = interpreter.run(calculation("report.rows('sales')[0]['tips']\n"))

    assert outcome.pieces == [] and "KeyError: 'tips'" in outcome.error
    assert agentcore.names == CALLS and agentcore.open_sessions == set()


def test_pieces_that_cannot_be_painted_come_back_as_the_error(agentcore):
    outcome = interpreter.run(calculation("report.pieces.append({'kind': 'pie', 'values': [1]})\n"))

    assert outcome.pieces == [] and "pie" in outcome.error
    assert agentcore.open_sessions == set()


def test_a_code_that_leaves_no_result_comes_back_as_its_error(agentcore):
    outcome = interpreter.run(calculation("import os\nos.remove('report.py')\nos._exit(9)\n"))

    assert outcome.pieces == [] and outcome.error
    assert agentcore.open_sessions == set()


def test_a_result_above_the_limit_comes_back_as_the_error(agentcore, monkeypatch):
    monkeypatch.setattr(interpreter, "MAX_RESULT_BYTES", 200)

    outcome = interpreter.run(calculation("report.sentence('x' * 300)\n"))

    assert outcome.pieces == [] and "200" in outcome.error
    assert agentcore.open_sessions == set()


# ── The time limit ───────────────────────────────────────────────────────────────────────────────────────────────────


def test_running_past_the_minute_is_refused_as_too_slow_and_the_session_is_closed(agentcore):
    agentcore.failures["executeCode"] = timed_out()

    with pytest.raises(interpreter.TooSlow) as slow:
        interpreter.run(calculation())

    assert (slow.value.code, slow.value.status) == ("reports.calculation_too_slow", 422)
    assert agentcore.names == [*CALLS[:3], CALLS[-1]] and agentcore.open_sessions == set()


def test_a_minute_without_an_answer_while_it_is_being_read_is_too_slow_too(agentcore):
    agentcore.stream_failures["executeCode"] = StreamReadTimeoutError(None, None, "Read timed out.")

    with pytest.raises(interpreter.TooSlow):
        interpreter.run(calculation())

    assert agentcore.open_sessions == set()


def test_a_timeout_writing_or_reading_is_the_environment_failing_not_the_code(agentcore):
    agentcore.failures["writeFiles"] = timed_out()

    with pytest.raises(interpreter.Unavailable):
        interpreter.run(calculation())

    assert agentcore.open_sessions == set()


# ── The session is always closed ─────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("tool", ["writeFiles", "executeCode", "readFiles"])
def test_the_environment_failing_at_any_step_is_unavailable_and_the_session_is_closed(agentcore, tool):
    agentcore.failures[tool] = refused()

    with pytest.raises(interpreter.Unavailable) as unavailable:
        interpreter.run(calculation())

    assert (unavailable.value.code, unavailable.value.status) == ("reports.calculation_unavailable", 503)
    assert agentcore.names[-1] == "StopCodeInterpreterSession" and agentcore.open_sessions == set()


@pytest.mark.parametrize(
    "failure",
    [
        EventStreamError({"Error": {"Code": "InternalServerException", "Message": "Boom"}}, "InvokeCodeInterpreter"),
        ProtocolError("Connection broken"),
    ],
    ids=["an error event", "a broken connection"],
)
def test_a_failure_while_the_answer_is_read_is_unavailable_and_the_session_is_closed(agentcore, failure):
    agentcore.stream_failures["readFiles"] = failure

    with pytest.raises(interpreter.Unavailable):
        interpreter.run(calculation())

    assert agentcore.open_sessions == set()


def test_an_unexpected_failure_still_closes_the_session_and_goes_on(agentcore):
    agentcore.failures["executeCode"] = KeyboardInterrupt()

    with pytest.raises(KeyboardInterrupt):
        interpreter.run(calculation())

    assert agentcore.names[-1] == "StopCodeInterpreterSession" and agentcore.open_sessions == set()


def test_a_session_that_does_not_open_has_nothing_to_close(agentcore):
    agentcore.failures["StartCodeInterpreterSession"] = refused("ServiceQuotaExceededException")

    with pytest.raises(interpreter.Unavailable):
        interpreter.run(calculation())

    assert agentcore.names == ["StartCodeInterpreterSession"]


def test_a_close_that_fails_leaves_the_result_and_says_which_session_ends_by_itself(agentcore, caplog):
    agentcore.failures["StopCodeInterpreterSession"] = refused("InternalServerException")

    with caplog.at_level(logging.WARNING, logger="apps.reports.interpreter"):
        outcome = interpreter.run(calculation())

    assert outcome.pieces[0].value == 14.5
    session = next(iter(agentcore.sessions))
    assert [record.levelname for record in caplog.records] == ["WARNING"]
    assert session in caplog.text and "120" in caplog.text


# ── What is calculated before any session ────────────────────────────────────────────────────────────────────────────


def test_a_source_above_100000_rows_is_too_much_data_and_no_session_opens(agentcore):
    rows = [{"n": n} for n in range(100_001)]

    with pytest.raises(interpreter.TooMuchData) as too_much:
        interpreter.run(calculation("", {"sales": SALES, "tickets": rows}))

    refused = (too_much.value.code, too_much.value.status, too_much.value.source)
    assert refused == ("reports.too_much_data", 422, "tickets")
    assert agentcore.calls == []


def test_a_source_of_100000_rows_is_calculated(agentcore):
    rows = [{"n": n} for n in range(100_000)]

    outcome = interpreter.run(calculation("report.number('Rows', len(report.rows('tickets')))\n", {"tickets": rows}))

    assert outcome.pieces[0].value == 100_000


def test_a_source_above_its_size_is_too_much_data_and_no_session_opens(agentcore, monkeypatch):
    monkeypatch.setattr(interpreter, "MAX_SOURCE_BYTES", 20)

    assert interpreter.run(calculation("", {"customers": [{"name": "Ana"}]})).error is None
    with pytest.raises(interpreter.TooMuchData) as too_much:
        interpreter.run(calculation("", {"customers": [{"name": "Ana María"}]}))

    assert too_much.value.source == "customers" and agentcore.names.count("StartCodeInterpreterSession") == 1


def test_without_the_environments_interpreter_nothing_is_calculated_and_it_says_so(agentcore, settings, caplog):
    settings.REPORTS_CODE_INTERPRETER_ID = ""

    with caplog.at_level(logging.ERROR, logger="apps.reports.interpreter"), pytest.raises(interpreter.Unavailable):
        interpreter.run(calculation())

    assert agentcore.calls == []
    assert "REPORTS_CODE_INTERPRETER_ID" in caplog.text


def test_what_each_refusal_says_in_spanish():
    with translation.override("es"):
        assert str(interpreter.TooSlow().message) == "El cálculo ha tardado demasiado."
        assert str(interpreter.TooMuchData("sales").message) == "Hay demasiados datos: acota el periodo o filtra."
        assert str(interpreter.Unavailable().message) == "Ahora no se puede calcular."


# ── The client of AWS ────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_client_waits_a_minute_at_most_and_never_runs_a_call_twice(monkeypatch):
    monkeypatch.setenv("AWS_REGION", "eu-central-1")

    client = REAL_CLIENT()

    config = client.meta.config
    assert client.meta.service_model.service_name == "bedrock-agentcore"
    assert (client.meta.region_name, config.read_timeout, config.connect_timeout) == ("eu-central-1", 60, 5)
    assert config.retries["total_max_attempts"] == 1


def test_the_client_is_in_ireland_when_the_environment_names_no_region(monkeypatch):
    monkeypatch.delenv("AWS_REGION", raising=False)

    assert REAL_CLIENT().meta.region_name == "eu-west-1" and "AWS_REGION" not in os.environ
