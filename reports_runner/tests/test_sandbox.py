import json
import os
import textwrap
import time

import pytest

from runner.request import Block
from runner.sandbox import STDOUT_LIMIT, TRUNCATED, run

LIMIT = 1_000_000


def block(code: str, timeout_seconds: float = 20, **sources: str) -> Block:
    return Block(code=textwrap.dedent(code), sources=sources, params={"limit": 2}, timeout_seconds=timeout_seconds)


def test_the_code_runs_on_its_data_and_its_outputs_and_prints_come_back(work_root):
    finished = run(block(
        """
        print("reading", len(data["sales"]), "rows")
        show.table(data["sales"].head(params["limit"]))
        """,
        sales="product,units\nCoffee,3\nTea,1\nCake,2\n",
    ), LIMIT)

    assert finished.result == {"ok": True, "outputs": [
        {"type": "table", "columns": ["product", "units"], "rows": [["Coffee", 3], ["Tea", 1]], "formats": {}},
    ]}
    assert (finished.stdout, finished.timed_out, finished.exit_code) == ("reading 3 rows\n", False, 0)


def test_the_data_are_files_in_a_new_folder_of_the_temporary_directory(work_root):
    finished = run(block(
        """
        import json, os
        show.text(os.getcwd())
        show.text(json.dumps([name for _, _, files in os.walk(".") for name in files]))
        """,
        sales="total\n1\n",
    ), LIMIT)

    folder, files = (output["text"] for output in finished.result["outputs"])
    files = json.loads(files)
    assert os.path.dirname(folder) == str(work_root)
    assert "request.json" in files
    assert any(name.endswith(".csv") for name in files)


def test_the_code_sees_none_of_the_function_s_environment(work_root, monkeypatch):
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "secret")
    monkeypatch.setenv("AWS_SESSION_TOKEN", "token")
    monkeypatch.setenv("AWS_LAMBDA_RUNTIME_API", "127.0.0.1:9001")
    monkeypatch.setenv("SOME_SETTING", "private")

    finished = run(block("import json, os\nshow.text(json.dumps(dict(os.environ)))\n"), LIMIT)

    seen = json.loads(finished.result["outputs"][0]["text"])
    # What the system adds on its own: Python's LC_CTYPE when it coerces the C locale to UTF-8, and macOS's encoding.
    added_by_the_system = {"LC_CTYPE", "__CF_USER_TEXT_ENCODING"}
    assert set(seen) - added_by_the_system == {"PATH", "HOME", "MPLCONFIGDIR", "MPLBACKEND", "PYTHONPATH"}
    assert seen["HOME"] == seen["MPLCONFIGDIR"]
    assert os.path.dirname(seen["HOME"]) == str(work_root)
    assert seen["MPLBACKEND"] == "Agg"


def test_a_block_past_its_time_is_stopped_with_what_it_printed(work_root):
    started = time.monotonic()

    finished = run(block('print("started")\nimport time\ntime.sleep(60)\n', timeout_seconds=3), LIMIT)

    assert time.monotonic() - started < 10
    assert (finished.timed_out, finished.result, finished.stdout) == (True, None, "started\n")


@pytest.mark.parametrize("timeout_seconds, timed_out", [(4, True), (20, False)], ids=["stopped", "ended"])
def test_no_process_the_block_started_outlives_it(work_root, timeout_seconds, timed_out):
    code = "import subprocess, time\nsleeper = subprocess.Popen(['sleep', '60'])\nprint(sleeper.pid, flush=True)\n"
    if timed_out:
        code += "time.sleep(60)\n"

    finished = run(block(code, timeout_seconds=timeout_seconds), LIMIT)

    assert finished.timed_out is timed_out
    sleeper = int(finished.stdout.split()[0])
    deadline = time.monotonic() + 5
    while alive(sleeper) and time.monotonic() < deadline:
        time.sleep(0.05)
    assert not alive(sleeper)


def alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


@pytest.mark.parametrize(
    "code, timeout_seconds",
    [("show.text('done')\n", 20), ("raise ValueError('wrong')\n", 20), ("import time\ntime.sleep(60)\n", 3)],
    ids=["done", "error", "timeout"],
)
def test_the_block_s_folder_is_removed_however_it_ends(work_root, code, timeout_seconds):
    run(block(code, timeout_seconds=timeout_seconds, sales="total\n1\n"), LIMIT)

    assert list(work_root.iterdir()) == []


def test_a_second_block_sees_nothing_of_the_first(work_root):
    run(block("open('left.txt', 'w').write('first')\nimport os\nshow.text(os.getcwd())\n"), LIMIT)

    finished = run(block("import glob, os\nshow.text(glob.glob(os.path.join(os.path.dirname(os.getcwd()), '*', '*')))"),
                   LIMIT)

    assert "left.txt" not in finished.result["outputs"][0]["text"]


def test_a_process_that_ends_without_a_result_says_how_it_ended(work_root):
    finished = run(block("import os\nprint('bye', flush=True)\nos._exit(3)\n"), LIMIT)

    assert (finished.result, finished.exit_code, finished.stdout) == (None, 3, "bye\n")


def test_a_result_over_the_limit_is_measured_and_never_read(work_root):
    finished = run(block("show.text('x' * 5000)\n"), 1000)

    assert finished.result is None
    assert finished.result_size > 1000


def test_what_the_block_prints_is_cut_at_the_limit(work_root):
    finished = run(block(f"print('é' * {STDOUT_LIMIT})\n"), LIMIT)

    assert finished.stdout.endswith(TRUNCATED)
    assert len(finished.stdout.encode()) <= STDOUT_LIMIT + len(TRUNCATED.encode()) + 3


def test_errors_and_warnings_the_process_writes_come_back_with_its_prints(work_root):
    finished = run(block("import sys\nprint('out')\nprint('warned', file=sys.stderr)\n"), LIMIT)

    assert finished.stdout == "out\nwarned\n"


def test_the_block_s_folder_starts_with_matplotlib_s_font_list_built_with_the_image(work_root, font_cache):
    finished = run(block("import os\nshow.text(' '.join(sorted(os.listdir(os.environ['MPLCONFIGDIR']))))\n"), LIMIT)

    listed = finished.result["outputs"][0]["text"].split()
    assert [name for name in listed if name.startswith("fontlist")] == [path.name for path in font_cache.iterdir()]


def test_what_a_block_leaves_anywhere_in_the_temporary_directory_is_removed_and_nothing_else(work_root):
    (work_root / "kept.txt").write_text("there before", encoding="utf-8")

    run(block(
        """
        import os
        root = os.path.dirname(os.getcwd())
        open(os.path.join(root, "chart.png"), "w").write("left")
        os.makedirs(os.path.join(root, "cache", "deep"))
        open(os.path.join(root, "cache", "deep", "x"), "w").write("left")
        os.symlink("/", os.path.join(root, "link"))
        """,
    ), LIMIT)

    assert sorted(path.name for path in work_root.iterdir()) == ["kept.txt"]
