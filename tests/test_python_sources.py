"""The Hub's own Python that the static guardrails read: ``base/``, ``control/`` and ``apps/``, outside their tests and
migrations, each file by its path from the Hub's root with its text."""

from pathlib import PurePosixPath

from python_sources import HUB_DIR, production_sources


def test_the_sources_are_the_production_python_of_base_control_and_the_apps():
    sources = dict(production_sources())
    assert {path.parts[0] for path in sources} == {"base", "control", "apps"}
    approvals = PurePosixPath("base/queries/approvals.py")
    assert sources[approvals] == (HUB_DIR / approvals).read_text(encoding="utf-8")


def test_no_test_and_no_migration_is_read():
    read = [path for path, _text in production_sources() if {"tests", "migrations"} & set(path.parts)]
    assert read == []
    assert (HUB_DIR / "base" / "tests").is_dir()
    assert (HUB_DIR / "base" / "migrations").is_dir()
