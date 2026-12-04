"""The program the Hub runs in a session of the isolated environment: it runs the block's code beside the ``report``
helper and leaves in ``result.json`` the pieces the code gave, or what stopped it, with the traceback of the block's
own lines. Run here as the environment runs it: this Python, in a process of its own, in the session's folder."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

SANDBOX = Path(__file__).resolve().parent.parent / "sandbox"


def run(folder: Path, code: str) -> dict:
    (folder / "report.py").write_text((SANDBOX / "report.py").read_text(encoding="utf-8"), encoding="utf-8")
    (folder / "context.json").write_text(json.dumps({"today": "2026-12-04", "timezone": "Europe/Madrid"}))
    (folder / "source-sales.json").write_text(json.dumps([{"total": 10}, {"total": 5}]))
    (folder / "block.py").write_text(code, encoding="utf-8")
    runner = (SANDBOX / "runner.py").read_text(encoding="utf-8")
    done = subprocess.run([sys.executable, "-I", "-c", runner], cwd=folder, capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads((folder / "result.json").read_text(encoding="utf-8"))


def test_it_leaves_the_pieces_the_code_gave_and_no_error(tmp_path):
    code = (
        "import report\n"
        "total = sum(row['total'] for row in report.rows('sales'))\n"
        "report.sentence(f'You sold {total} on {report.today():%d/%m}.')\n"
        "report.number('Sales', total, format='money')\n"
    )

    assert run(tmp_path, code) == {
        "pieces": [
            {"kind": "sentence", "text": "You sold 15 on 04/12."},
            {"kind": "number", "label": "Sales", "value": 15, "format": "money"},
        ],
        "error": None,
    }


def test_the_code_finds_report_without_importing_it(tmp_path):
    assert run(tmp_path, "report.sentence('ok')\n") == {"pieces": [{"kind": "sentence", "text": "ok"}], "error": None}


def test_what_stopped_the_code_comes_back_with_the_traceback_of_its_own_lines(tmp_path):
    result = run(tmp_path, "import report\nreport.sentence('half way')\nrows = report.rows('sales')\nrows[0]['tips']\n")

    assert result["pieces"] == [{"kind": "sentence", "text": "half way"}]
    assert result["error"].startswith("Traceback (most recent call last):\n")
    assert 'File "block.py", line 4' in result["error"] and result["error"].endswith("KeyError: 'tips'\n")
    assert result["error"].count('File "') == 1, "only the block's own line, none of the program that ran it"


@pytest.mark.parametrize("stop", ["raise SystemExit(0)", "raise KeyboardInterrupt", "import sys; sys.exit(3)"])
def test_a_code_that_tries_to_end_the_program_is_stopped_as_an_error(tmp_path, stop):
    result = run(tmp_path, stop)

    assert result["pieces"] == [] and result["error"]


def test_a_code_with_a_syntax_error_says_where(tmp_path):
    result = run(tmp_path, "report.sentence('x'\n")

    assert 'File "block.py", line 1' in result["error"] and "SyntaxError" in result["error"]


def test_pieces_that_are_not_json_come_back_as_the_error(tmp_path):
    result = run(tmp_path, "report.pieces.append({'kind': 'number', 'value': float('nan')})\n")

    assert result["pieces"] == [] and "JSON" in result["error"]
