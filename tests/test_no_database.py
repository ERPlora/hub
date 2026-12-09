"""``-p scripts.no_database``: the pytest plugin with which ``scripts/checks.sh fast`` runs the tests that walk the whole
repository. It leaves out every test that needs a database, whether its mark says so or a fixture reaches one, so that
none of them stops on a database error instead of on what it checks; the CI runs them.
"""

import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parent.parent
TESTS = '''import pytest


@pytest.fixture
def stocked(db):
    return 1


def test_reads_files():
    assert True


@pytest.mark.django_db
def test_marked():
    raise AssertionError("it needed a database")


def test_with_the_database(db):
    raise AssertionError("it needed a database")


def test_through_a_fixture(stocked):
    raise AssertionError("it needed a database")


@pytest.mark.django_db(transaction=True)
class TestMarkedClass:
    def test_in_it(self):
        raise AssertionError("it needed a database")
'''


@pytest.mark.parametrize("workers", [[], ["-n", "2"]], ids=["one-process", "on-workers"])
def test_every_test_that_needs_a_database_is_left_out_and_the_rest_run(tmp_path, workers):
    (tmp_path / "test_probe.py").write_text(TESTS, encoding="utf-8")
    environment = {key: value for key, value in os.environ.items() if not key.startswith(("PYTEST_", "DJANGO_"))}
    environment["PYTHONPATH"] = str(REPO)
    done = subprocess.run(
        [sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "-p", "scripts.no_database", *workers],
        cwd=tmp_path,
        env=environment,
        capture_output=True,
        text=True,
        timeout=300,
        check=False,
    )
    output = done.stdout + done.stderr
    # Each test that needs a database fails if it runs, and pytest-django skips it without Django's settings. On
    # workers, xdist leaves the deselected out of its summary.
    assert done.returncode == 0, output[-4000:]
    assert re.match(r"1 passed(, 4 deselected)? in ", output.splitlines()[-1]), output[-4000:]
