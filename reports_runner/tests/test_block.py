import json
import subprocess
import sys
import textwrap
from pathlib import Path

import pytest

from runner.block import execute

PROJECT = Path(__file__).resolve().parents[1]


@pytest.fixture
def request_for(tmp_path):
    sales = tmp_path / "sales.csv"
    sales.write_text("date,total,staff\n2026-11-01,10.5,Ana\n2026-11-01,4.5,Luis\n2026-11-02,5,Ana\n", encoding="utf-8")

    def build(code: str, params: dict | None = None) -> dict:
        return {"code": textwrap.dedent(code), "sources": {"sales": str(sales)}, "params": params or {}}

    return build


def test_the_code_sees_data_params_and_show_and_its_outputs_come_back(request_for):
    result = execute(request_for(
        """
        sales = data["sales"]
        by_day = sales.groupby(sales["date"].dt.day)["total"].sum()
        show.figure("Sales", sales["total"].sum(), format="currency")
        show.chart(by_day, kind="line", title=params["title"])
        """,
        {"title": "November"},
    ))

    assert result == {"ok": True, "outputs": [
        {"type": "figure", "label": "Sales", "value": 20.0, "format": "currency"},
        {"type": "chart", "kind": "line", "title": "November", "labels": ["1", "2"], "values": [15.0, 5.0], "format": "number"},
    ]}


def test_the_code_writes_the_dates_and_the_amounts_of_its_texts_with_the_language_and_the_currency_of_its_params(request_for):
    result = execute(request_for(
        """
        first = data["sales"].iloc[0]
        show.text(f"El {fmt.date(first['date'])} vendiste {fmt.amount(first['total'])}, el {fmt.percent(50)}")
        """,
        {"language": "es", "currency": "EUR"},
    ))

    assert result["outputs"] == [{"type": "text", "text": "El 1 de noviembre de 2026 vendiste 10,50\xa0€, el 50\xa0%"}]


def test_the_code_runs_as_a_main_module(request_for):
    result = execute(request_for('if __name__ == "__main__":\n    show.text("main")\n'))

    assert result["outputs"] == [{"type": "text", "text": "main"}]


def test_an_error_of_the_code_comes_back_with_its_message_and_a_traceback_of_the_block(request_for):
    result = execute(request_for(
        """
        sales = data["sales"]
        sales["missing"].sum()
        """,
    ))

    error = result["error"]
    assert result["ok"] is False
    assert error["kind"] == "code_error"
    assert error["message"] == "KeyError: 'missing'"
    assert error["traceback"].startswith("Traceback (most recent call last):\n")
    assert 'File "<block>", line 3' in error["traceback"]
    assert 'sales["missing"].sum()' in error["traceback"]
    assert "block.py" not in error["traceback"]


def test_a_syntax_error_says_where_it_is(request_for):
    error = execute(request_for("total = data['sales'][\n"))["error"]

    assert error["kind"] == "code_error"
    assert error["message"].startswith("SyntaxError: ")
    assert 'File "<block>", line 1' in error["traceback"]


def test_an_exit_of_the_code_is_an_error_of_the_code(request_for):
    error = execute(request_for("import sys\nsys.exit(3)\n"))["error"]

    assert (error["kind"], error["message"]) == ("code_error", "SystemExit: 3")


def test_data_that_cannot_be_read_is_a_bad_request_before_the_code_runs(tmp_path):
    broken = tmp_path / "broken.csv"
    broken.write_text("a,b\n1,2\n1,2,3,4\n", encoding="utf-8")

    result = execute({"code": "show.text('ran')", "sources": {"sales": str(broken)}, "params": {}})

    assert result["ok"] is False
    assert result["error"]["kind"] == "bad_request"
    assert "sales" in result["error"]["message"]


def test_the_process_reads_its_request_and_writes_its_result_in_its_folder(tmp_path):
    (tmp_path / "sales.csv").write_text("total\n2\n3\n", encoding="utf-8")
    code = "print('hello')\nshow.figure('Sum', data['sales']['total'].sum())"
    request = {"code": code, "sources": {"sales": "sales.csv"}, "params": {}}
    (tmp_path / "request.json").write_text(json.dumps(request), encoding="utf-8")

    done = subprocess.run([sys.executable, "-m", "runner.block"], cwd=tmp_path, env={"PYTHONPATH": str(PROJECT)},
                          capture_output=True, text=True, check=False)

    assert (done.returncode, done.stdout) == (0, "hello\n"), done.stderr
    result = json.loads((tmp_path / "result.json").read_text(encoding="utf-8"))
    assert result == {"ok": True, "outputs": [{"type": "figure", "label": "Sum", "value": 5.0, "format": "number"}]}
