"""``manage.py run_worker``: the ``worker`` task, long-running (aws-next README, «Contrato app ↔ infra»).

SIGTERM (ECS stopping the task) and SIGINT (Ctrl-C) only ask ``base.worker.run`` to stop; it exits
with its code, 0 within the 30 s of ECS's ``stopTimeout``. In-process, the test's own handlers stand
guard, so a command that forgot to install or restore its own never stops pytest; then a real
process, against this suite's databases, from the start line to SIGTERM, also when it starts before
the SaaS has migrated the ``shared`` schema (as on the first deploy): it waits, running, and
registers once the tables exist.
"""

import math
import os
import queue
import signal
import subprocess
import sys
import threading
import time
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command
from django.db import connections

from base import catalog, worker
from base.catalog.errors import SharedSchemaNotReady
from base.stop_request import StopRequest
from shared.models import App, AppDoc

HUB_DIR = Path(__file__).resolve().parent.parent.parent
STOP_TIMEOUT = 30  # ECS's stopTimeout of the worker task
# What the real process gets to write each line it is waited for: a loaded machine took minutes to import Django
# (hub#759). A process that ends stops the wait at once (its output ends), so this only bounds one that hangs alive.
STARTUP = 5 * 60


@pytest.fixture
def guard():
    """Handlers of our own on SIGTERM and SIGINT for the test; the previous ones come back after."""
    received: list[int] = []

    def handler(signum, frame):
        received.append(signum)

    previous = {
        sig: signal.signal(sig, handler) for sig in (signal.SIGTERM, signal.SIGINT)
    }
    yield handler, received
    for sig, old in previous.items():
        signal.signal(sig, old)


def run_worker() -> str:
    out = StringIO()
    call_command("run_worker", stdout=out)
    return out.getvalue()


def test_databases_only_asks_the_worker_to_make_and_drop_the_hubs_databases_alone(monkeypatch, guard):
    asked = []
    monkeypatch.setattr(worker, "run", lambda stop, **options: asked.append(options) or 0)

    call_command("run_worker", "--databases-only", stdout=StringIO())
    call_command("run_worker", stdout=StringIO())

    assert asked == [{"databases_only": True}, {"databases_only": False}]


@pytest.mark.parametrize(
    "sig", [signal.SIGTERM, signal.SIGINT], ids=["SIGTERM", "SIGINT"]
)
def test_a_signal_asks_the_worker_to_stop_and_it_exits_0(monkeypatch, guard, sig):
    handler, received = guard
    seen = {}

    def fake_run(stop: StopRequest, **kwargs) -> int:
        signal.raise_signal(sig)
        seen["stop"] = stop.is_set()
        return 0

    monkeypatch.setattr(worker, "run", fake_run)

    out = run_worker()

    assert seen == {"stop": True}
    assert received == []  # the command's handler took it, not the guard
    assert "worker: started" in out
    # Its handlers are gone with it.
    assert signal.getsignal(signal.SIGTERM) is handler
    assert signal.getsignal(signal.SIGINT) is handler


def test_a_failed_worker_exits_with_its_code(monkeypatch, guard):
    handler, _ = guard
    monkeypatch.setattr(worker, "run", lambda stop, **kwargs: 1)

    with pytest.raises(
        CommandError, match="the worker stopped with exit code 1"
    ) as raised:
        run_worker()

    assert raised.value.returncode == 1
    assert signal.getsignal(signal.SIGTERM) is handler


def test_a_sigterm_while_it_waits_for_the_shared_schema_exits_0(monkeypatch, guard):
    _, received = guard
    attempts: list[int] = []
    # ECS stops the task while the worker waits for the SaaS's migration: a real SIGTERM, to the
    # main thread, where the handlers run.
    sigterm = threading.Timer(
        0.2, signal.pthread_kill, args=(threading.main_thread().ident, signal.SIGTERM)
    )

    def register_apps():
        attempts.append(len(attempts) + 1)
        if len(attempts) > 1:
            # The SIGTERM did not stop it during the 5 s wait: the worker fails (1) and so does the test.
            raise AssertionError("register_apps retried after SIGTERM")
        sigterm.start()
        raise SharedSchemaNotReady(["shared.app", "shared.app_doc"])

    monkeypatch.setattr(catalog.register_apps, "register_apps", register_apps)
    started = time.monotonic()
    try:
        out = run_worker()  # no CommandError: exit code 0
    finally:
        # Never a SIGTERM after the guard is gone: it would kill pytest.
        sigterm.cancel()
        if sigterm.is_alive():
            sigterm.join()

    assert time.monotonic() - started < 4  # the first wait (5 s) was cut short
    assert attempts == [1]
    assert received == []  # the command's handler took it, not the guard
    assert "worker: stopped" in out


def worker_env() -> dict[str, str]:
    """This suite's databases (``default`` and ``shared``), as the infra passes them to the task."""
    default, shared = (
        connections["default"].settings_dict,
        connections["shared"].settings_dict,
    )
    return {
        **os.environ,
        "DEBUG": "True",
        "PYTHONUNBUFFERED": "1",
        "DB_HOST": default["HOST"],
        "DB_PORT": str(default["PORT"]),
        "DB_NAME": default["NAME"],
        "DB_USER": default["USER"],
        "DB_PASSWORD": default["PASSWORD"],
        "SHARED_DB_NAME": shared["NAME"],
        "SHARED_DB_USER": shared["USER"],
        "SHARED_DB_PASSWORD": shared["PASSWORD"],
    }


def read_lines(stream, lines: queue.Queue) -> None:
    for line in stream:
        lines.put(line)
    lines.put(None)  # end of output


def wait_for(lines: queue.Queue, text: str, seen: list[str]) -> None:
    deadline = time.monotonic() + STARTUP
    while (remaining := deadline - time.monotonic()) > 0:
        try:
            line = lines.get(timeout=remaining)
        except queue.Empty:
            break
        if line is None:
            break
        seen.append(line)
        if text in line:
            return
    pytest.fail(f"the worker never wrote {text!r}; its output:\n{''.join(seen)}")


class LoadedMachine:
    """``wait_for``'s clock and queue on a machine of its own: the worker's next line comes ``after`` seconds of
    silence (``None``: its output ends, the process is gone); once read, nothing more comes, as from a real queue."""

    def __init__(self, after: float, line: str | None):
        self.now = 0.0
        self.after = after
        self.line = line
        self.read = False

    def monotonic(self) -> float:
        return self.now

    def get(self, timeout: float) -> str | None:
        if self.read or self.after > timeout:
            self.now += timeout
            raise queue.Empty
        self.now += self.after
        self.read = True
        return self.line


@pytest.fixture
def loaded(monkeypatch):
    """Puts ``wait_for`` on a ``LoadedMachine``'s clock; the test reads from the same machine."""

    def on(after: float, line: str | None) -> LoadedMachine:
        machine = LoadedMachine(after, line)
        monkeypatch.setattr(sys.modules[__name__], "time", machine)
        return machine

    return on


def test_wait_for_gives_a_loaded_machine_minutes_to_start_the_worker(loaded):
    # hub#759: at load 20–23 with `-n 4`, the real process said nothing for 60 s and the test failed with an empty
    # output; the same file alone, at the same load, passed in 73 s. Load 50–90 took about 3 min to import Django.
    machine = loaded(after=3 * 60, line="INFO base.worker worker: started\n")
    seen: list[str] = []

    wait_for(machine, "worker: started", seen)

    assert seen == ["INFO base.worker worker: started\n"]


def test_wait_for_stops_the_moment_the_worker_ends_without_writing_it(loaded):
    machine = loaded(after=1, line=None)

    with pytest.raises(pytest.fail.Exception, match="never wrote 'worker: started'"):
        wait_for(machine, "worker: started", [])

    assert machine.now == 1


def test_wait_for_gives_up_within_five_minutes_on_a_worker_that_hangs_silent(loaded):
    machine = loaded(after=math.inf, line="INFO base.worker worker: started\n")

    with pytest.raises(pytest.fail.Exception, match="never wrote 'worker: started'"):
        wait_for(machine, "worker: started", [])

    assert 0 < machine.now <= 5 * 60


def start_worker() -> tuple[subprocess.Popen, queue.Queue]:
    """``manage.py run_worker`` as the task runs it, its output (stdout and stderr) line by line."""
    process = subprocess.Popen(
        [sys.executable, "manage.py", "run_worker"],
        cwd=HUB_DIR,
        env=worker_env(),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    lines: queue.Queue = queue.Queue()
    threading.Thread(
        target=read_lines, args=(process.stdout, lines), daemon=True
    ).start()
    return process, lines


def stop_worker(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.kill()
        process.wait()


# The real command and the real loop, waiting for the shared schema (no database is needed). The first run gets the signal
# at the first line its wait runs, the next one at the second, and so on until a wait ends with no line left. A run that
# hangs is ended by the watchdog, which writes where it was.
SIGNAL_AT_EVERY_LINE = """
import faulthandler, itertools, signal, sys
import django
from django.core.management import call_command

django.setup()
from base import catalog, worker

def not_migrated():
    raise catalog.errors.SharedSchemaNotReady(["shared.app"])

catalog.register_apps.register_apps = not_migrated
worker.RETRY_FIRST_SECONDS = 0.001
real_run = worker.run

def run_with_the_signal_at(line):
    lines, sent = itertools.count(), []

    def trace(frame, event, arg):
        if event == "line" and next(lines) == line:
            sent.append(line)
            signal.raise_signal(signal.SIGTERM)
        return trace

    def run(stop, **options):
        def wait(seconds):
            sys.settrace(trace)
            try:
                stop.wait(seconds)
            finally:
                sys.settrace(None)
            if not sent:
                signal.raise_signal(signal.SIGTERM)

        return real_run(stop, wait=wait, **options)

    worker.run = run
    call_command("run_worker")
    return bool(sent)

faulthandler.dump_traceback_later(int(sys.argv[1]), exit=True)
tried = sum(1 for _ in itertools.takewhile(run_with_the_signal_at, itertools.count()))
print("stopped at every line:", tried)
"""


def test_the_real_process_stops_whatever_its_wait_is_doing_when_the_signal_lands():
    ended = subprocess.run(
        [sys.executable, "-c", SIGNAL_AT_EVERY_LINE, str(STOP_TIMEOUT)],
        cwd=HUB_DIR,
        env={"DJANGO_SETTINGS_MODULE": "config.settings", **worker_env()},
        capture_output=True,
        text=True,
        timeout=STARTUP,
    )

    assert ended.returncode == 0, ended.stdout + ended.stderr
    tried = int(ended.stdout.rpartition("stopped at every line:")[2])
    assert tried > 0  # the signal did land inside the wait


def shared_tables_exist() -> bool:
    with connections["shared"].cursor() as cursor:
        cursor.execute("""SELECT to_regclass('"shared"."app"'), to_regclass('"shared"."app_doc"')""")
        return None not in cursor.fetchone()


def create_shared_tables() -> None:
    """What the SaaS's migration does (as the ``shared_schema`` fixture): both tables, committed."""
    with connections["shared"].schema_editor() as editor:
        editor.create_model(App)
        editor.create_model(AppDoc)


@pytest.mark.django_db(transaction=True, databases=["default", "shared"])
@pytest.mark.usefixtures("shared_schema")
def test_the_real_process_registers_the_apps_and_exits_0_on_sigterm():
    assert not App.objects.exists()
    process, lines = start_worker()
    seen: list[str] = []
    try:
        wait_for(lines, "worker: started", seen)
        wait_for(lines, "worker: waiting for work", seen)

        process.send_signal(signal.SIGTERM)
        sent = time.monotonic()
        code = process.wait(timeout=STOP_TIMEOUT)

        assert code == 0, "".join(seen)
        assert time.monotonic() - sent < STOP_TIMEOUT
        assert App.objects.filter(id="demo").exists()
    finally:
        stop_worker(process)
        # The process committed its rows: they go, so the next test finds the registry empty.
        AppDoc.objects.all().delete()
        App.objects.all().delete()


@pytest.mark.django_db(transaction=True, databases=["default", "shared"])
@pytest.mark.usefixtures("shared_schema")
def test_the_real_process_waits_running_until_the_saas_migrates_then_registers():
    # As on the first deploy: the worker started before saas-migrate created shared's tables.
    with connections["shared"].cursor() as cursor:
        cursor.execute('DROP TABLE "shared"."app_doc"')
        cursor.execute('DROP TABLE "shared"."app"')
    process, lines = start_worker()
    seen: list[str] = []
    try:
        wait_for(lines, "shared schema not migrated yet; retrying in 5 s", seen)
        # Still running and not working: ECS sees a stable task, and nothing ran unregistered.
        assert process.poll() is None, "".join(seen)
        assert not any("waiting for work" in line for line in seen)

        create_shared_tables()  # saas-migrate, at last
        wait_for(lines, "worker: waiting for work", seen)
        assert App.objects.filter(id="demo").exists()

        process.send_signal(signal.SIGTERM)
        assert process.wait(timeout=STOP_TIMEOUT) == 0, "".join(seen)
    finally:
        stop_worker(process)
        if not shared_tables_exist():
            create_shared_tables()
        AppDoc.objects.all().delete()
        App.objects.all().delete()
