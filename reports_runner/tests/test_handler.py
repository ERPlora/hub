import base64
import json
import subprocess
import sys
import textwrap
from pathlib import Path

import pytest

from runner import handler

PROJECT = Path(__file__).resolve().parents[1]
SALES = "date,total,staff\n2026-11-01T10:15:00,10.5,Ana\n2026-11-01T13:40:00,4.5,Luis\n2026-11-02T11:05:00,5,Ana\n"


def invoke(code: str, timeout_seconds: float = 30, **extra) -> dict:
    event = {"code": textwrap.dedent(code), "sources": {"sales": {"format": "csv", "content": SALES}},
             "params": {"date_from": "2026-11-01"}, "timeout_seconds": timeout_seconds, **extra}
    response = handler.handle(event, None)
    assert json.loads(json.dumps(response, allow_nan=False)) == response, "the response is strict JSON"
    return response


def test_a_block_answers_its_outputs_what_it_printed_and_how_long_it_took():
    response = invoke(
        """
        import matplotlib.pyplot as plt
        sales = data["sales"]
        print("rows:", len(sales))
        by_hour = sales.groupby(sales["date"].dt.hour)["total"].sum()
        show.figure("Sales", sales["total"].sum(), format="currency")
        show.chart(by_hour, kind="bar", title="From " + params["date_from"])
        fig, ax = plt.subplots()
        ax.bar(by_hour.index, by_hour.values)
        show.image(fig)
        """,
    )

    assert set(response) == {"ok", "outputs", "stdout", "duration_ms"}
    assert response["ok"] is True
    figure, chart, image = response["outputs"]
    assert figure == {"type": "figure", "label": "Sales", "value": 20.0, "format": "currency"}
    assert chart == {"type": "chart", "kind": "bar", "title": "From 2026-11-01", "labels": ["10", "11", "13"],
                     "values": [10.5, 5.0, 4.5], "format": "number"}
    assert base64.b64decode(image["data"]).startswith(b"\x89PNG")
    assert response["stdout"] == "rows: 3\n"
    assert isinstance(response["duration_ms"], int) and response["duration_ms"] > 0


def test_a_code_that_only_looks_at_the_data_answers_what_it_printed_and_nothing_to_show():
    """The model's first code for «Sales by payment method in a bar chart» on the Hub's sales: the Hub tells the model
    what it printed, never the person (apps/reports/tests/test_runs.py hears this same answer)."""
    sales = "total,payment_method_name\n1.5,Card\n12,Card\n1,Cash\n"
    response = invoke('print(data["sales"]["payment_method_name"].value_counts().to_dict())\n',
                      sources={"sales": {"format": "csv", "content": sales}})

    assert (response["ok"], response["outputs"], response["stdout"]) == (True, [], "{'Card': 2, 'Cash': 1}\n")


def error_of(response: dict) -> dict:
    assert set(response) == {"ok", "error", "stdout", "duration_ms"}
    assert response["ok"] is False
    assert set(response["error"]) == {"kind", "message", "traceback"}
    return response["error"]


def test_an_error_of_the_code_answers_its_message_and_traceback_for_the_model_to_fix_it():
    response = invoke('print("before")\ndata["sales"]["amount"].sum()\n')

    error = error_of(response)
    assert error["kind"] == "code_error"
    assert error["message"] == "KeyError: 'amount'"
    assert 'File "<block>", line 2' in error["traceback"]
    assert response["stdout"] == "before\n"


def test_a_block_past_its_time_answers_a_timeout_with_what_it_printed():
    response = invoke('print("working")\nimport time\ntime.sleep(60)\n', timeout_seconds=3)

    error = error_of(response)
    assert error["kind"] == "timeout"
    assert "3 s" in error["message"]
    assert response["stdout"] == "working\n"
    assert response["duration_ms"] < 10_000


def test_a_block_whose_process_dies_answers_a_code_error_with_how_it_ended():
    error = error_of(invoke("import os\nos._exit(7)\n"))

    assert error["kind"] == "code_error"
    assert "exit code 7" in error["message"]


def test_outputs_over_what_a_response_can_carry_answer_output_too_large():
    response = invoke("import os\nshow.file('big.bin', os.urandom(5_000_000))\n")

    error = error_of(response)
    assert error["kind"] == "output_too_large"
    assert "5.5 MB" in error["message"]
    assert len(json.dumps(response)) < 100_000


def test_a_response_over_the_limit_with_what_was_printed_answers_output_too_large(monkeypatch):
    monkeypatch.setattr(handler, "MAX_RESPONSE_BYTES", 3_000)

    response = invoke("print('p' * 2_000)\nshow.text('t' * 2_000)\n")

    assert error_of(response)["kind"] == "output_too_large"
    assert response["stdout"] == "p" * 2_000 + "\n"


@pytest.mark.parametrize(
    "event",
    [None, "code", {"sources": {}},
     {"code": "show.text(1)", "sources": {"sales": {"format": "parquet", "content": ""}}}],
    ids=["nothing", "text", "no-code", "unknown-format"],
)
def test_a_malformed_event_answers_bad_request_without_running_anything(event):
    response = handler.handle(event, None)

    error = error_of(response)
    assert (error["kind"], error["traceback"], response["stdout"]) == ("bad_request", "", "")


def test_data_that_cannot_be_read_answers_bad_request():
    response = handler.handle(
        {"code": "show.text(1)", "sources": {"sales": {"format": "csv", "content": "a,b\n1,2\n1,2,3,4\n"}}}, None,
    )

    error = error_of(response)
    assert error["kind"] == "bad_request"
    assert "'sales'" in error["message"]


def test_the_function_itself_never_loads_pandas():
    """The function only starts processes: what the block's process loads would only slow its start."""
    done = subprocess.run(
        [sys.executable, "-c",
         "import sys, runner.handler; print(sorted({'pandas', 'numpy', 'matplotlib'} & set(sys.modules)))"],
        cwd=PROJECT, capture_output=True, text=True, check=True,
    )

    assert done.stdout == "[]\n"
