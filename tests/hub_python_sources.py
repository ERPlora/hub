"""The Hub's own Python a guardrail reads: ``base/``, ``control/`` and ``apps/``, outside ``tests/`` and the
migrations, as ``(path relative to the Hub, its text)``."""

from pathlib import Path, PurePosixPath

HUB_DIR = Path(__file__).resolve().parent.parent
SOURCE_ROOTS = ("base", "control", "apps")


def hub_python_sources():
    for root in SOURCE_ROOTS:
        for path in sorted((HUB_DIR / root).rglob("*.py")):
            relative = PurePosixPath(path.relative_to(HUB_DIR).as_posix())
            if {"tests", "migrations"} & set(relative.parts):
                continue
            yield relative, path.read_text(encoding="utf-8")
