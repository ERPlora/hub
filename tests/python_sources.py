"""The Hub's own Python that the static guardrails read: ``base/``, ``control/`` and ``apps/``, outside their tests and
migrations."""

from collections.abc import Iterator
from pathlib import Path, PurePosixPath

HUB_DIR = Path(__file__).resolve().parent.parent
SOURCE_ROOTS = ("base", "control", "apps")


def production_sources() -> Iterator[tuple[PurePosixPath, str]]:
    """Each production file of Python, by its path from the Hub's root, with its text."""
    for root in SOURCE_ROOTS:
        for path in sorted((HUB_DIR / root).rglob("*.py")):
            relative = PurePosixPath(path.relative_to(HUB_DIR).as_posix())
            if {"tests", "migrations"} & set(relative.parts):
                continue
            yield relative, path.read_text(encoding="utf-8")
