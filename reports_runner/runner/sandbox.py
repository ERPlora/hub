"""Runs a block in a process of its own, in a new folder of the temporary directory, and removes the folder after.

The process gets none of the function's environment (the role's credentials are there), only a time limit, and
every process it starts dies with it. What it leaves in the temporary directory, the function's only writable place,
is removed too, so nothing of one block is left for the next.
"""

import contextlib
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO

from runner.protocol import REQUEST, RESULT
from runner.request import Block

#: Where runner/ lives; in the image, its libraries too.
CODE_ROOT = Path(__file__).resolve().parents[1]
#: matplotlib's font list, built once with the image (the Dockerfile): every block's folder starts with a copy, or each
#: block that draws would spend its first second building it again.
FONT_CACHE = CODE_ROOT / "matplotlib-fonts"
#: How much of what the block prints comes back, in bytes.
STDOUT_LIMIT = 10_000
TRUNCATED = "\n[output truncated]"


@dataclass(frozen=True)
class Finished:
    stdout: str
    timed_out: bool
    #: The process's exit code; None when it was stopped.
    exit_code: int | None
    #: What the block wrote as its result; None when it wrote none, or one over the limit.
    result: dict | None
    result_size: int


def run(block: Block, max_result_bytes: int) -> Finished:
    root = Path(tempfile.gettempdir())
    before = set(root.iterdir())
    try:
        return run_in_folder(block, max_result_bytes)
    finally:
        for path in set(root.iterdir()) - before:
            remove(path)


def remove(path: Path) -> None:
    if path.is_dir() and not path.is_symlink():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)


def run_in_folder(block: Block, max_result_bytes: int) -> Finished:
    with tempfile.TemporaryDirectory(prefix="block-") as folder, tempfile.TemporaryFile() as output:
        workdir = Path(folder)
        prepare(workdir, block)
        timed_out, exit_code = execute(workdir, block.timeout_seconds, output)
        result, size = read_result(workdir / RESULT, max_result_bytes)
        return Finished(stdout=read_stdout(output), timed_out=timed_out, exit_code=exit_code, result=result,
                        result_size=size)


def prepare(workdir: Path, block: Block) -> None:
    """The data as files, under file names of their own: a source's name is the block's, never a path."""
    (workdir / "sources").mkdir()
    files = {}
    for number, (name, content) in enumerate(block.sources.items()):
        files[name] = f"sources/{number}.csv"
        (workdir / files[name]).write_text(content, encoding="utf-8")
    request = {"code": block.code, "sources": files, "params": block.params}
    (workdir / REQUEST).write_text(json.dumps(request), encoding="utf-8")
    if FONT_CACHE.is_dir():
        shutil.copytree(FONT_CACHE, workdir, dirs_exist_ok=True)


def environment(workdir: Path) -> dict[str, str]:
    return {
        "PATH": os.environ.get("PATH", os.defpath),
        "HOME": str(workdir),
        "MPLCONFIGDIR": str(workdir),
        "MPLBACKEND": "Agg",
        "PYTHONPATH": str(CODE_ROOT),
    }


def execute(workdir: Path, seconds: float, output: BinaryIO) -> tuple[bool, int | None]:
    """Whether the block ran past its time, and its exit code when it did not."""
    process = subprocess.Popen(
        [sys.executable, "-u", "-m", "runner.block"], cwd=workdir, env=environment(workdir),
        stdin=subprocess.DEVNULL, stdout=output, stderr=subprocess.STDOUT, start_new_session=True,
    )
    try:
        return False, process.wait(timeout=seconds)
    except subprocess.TimeoutExpired:
        return True, None
    finally:
        # The block's process leads a group of its own: every process it started, still running or not, goes too.
        with contextlib.suppress(ProcessLookupError):
            os.killpg(process.pid, signal.SIGKILL)
        process.wait()


def read_result(path: Path, limit: int) -> tuple[dict | None, int]:
    if not path.is_file():
        return None, 0
    size = path.stat().st_size
    if size > limit:
        return None, size
    try:
        result = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        return None, size
    return (result if isinstance(result, dict) else None), size


def read_stdout(output: BinaryIO) -> str:
    output.seek(0)
    head = output.read(STDOUT_LIMIT + 1)
    text = head[:STDOUT_LIMIT].decode("utf-8", errors="replace")
    return text + TRUNCATED if len(head) > STDOUT_LIMIT else text
