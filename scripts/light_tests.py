"""Which tests a light run of the CI runs (.github/workflows/test.yml), on a branch that enters develop.

    uv run --no-project python -m scripts.light_tests --base <ref> --shards <the whole suite's>

A light run fits a few jobs of the small runners and ends in minutes. It runs the guardrails, the changed apps, the
changed test modules, the tests named after the other changed modules, the tests that hold a closed list of what the
branch changes (CONTRACTS) and, while the whole stays within BUDGET, the apps that depend on the changed ones and the
tests that name a changed frontend. Its browser smoke runs, in one job, the @smoke specs named after the apps whose
screens the branch changes. What it leaves out goes to the run's log, and the merge queue runs everything before a
promotion reaches main. A promotion's own branch changes nothing, so it runs no test here. Only when it cannot read the
code, as a syntax newer than the Python it runs on, does it run the whole suite.

It writes to stdout the outputs affected_tests.py writes for a full run, ``paths``, ``shards`` and ``frontend``, and
``smoke``, the smoke's specs, space apart. A base that cannot be compared with fails the run.
"""

import argparse
import json
import re
from collections.abc import Iterable
from pathlib import Path

from scripts.affected_tests import (
    APPS,
    FRONTEND,
    TEST_MODULE,
    affected,
    app_graph,
    app_of,
    changed_files,
    frontend_tests,
    read_by,
    say,
    server_only,
    testpaths,
)
from scripts.checks import named_tests

TEST = re.compile(r"^\s*(?:async )?def test_", re.MULTILINE)
#: The test functions a light run adds beyond what the branch itself changes: about a fifth of the suite.
BUDGET = 5000
#: The test functions of a shard, about eight minutes of a small runner, and the most shards a light run asks for.
PER_SHARD = 1700
MOST_SHARDS = 3
#: The changes no test is named after that a test holding a closed list of them catches: the map of every route, which
#: the test of base's routes compares with its list; a migration, which the code of before has to survive; and the
#: operations of an app or of the platform, whose cards' reads need a sample of the data they take.
CONTRACTS = (
    (re.compile(r"frontend/generated/operations\.json"), "base/tests/test_api.py"),
    (re.compile(r"(?:\w+/)+migrations/\d{4}_\w+\.py"), "base/tests/test_migration_safety.py"),
    (re.compile(r"(?:base|apps/\w+)/(?:services|queries|schemas)(?:/\w+)*\.py"), "base/tests/test_card_reads.py"),
)
#: A test of the frontend, which no screen draws.
FRONTEND_TEST = re.compile(r"(?:.+/)?__tests__/.+|.+\.test\.ts")
#: An app's screen: its frontend, by the app's name.
SCREEN = re.compile(r"apps/(\w+)/frontend/.+")
SPECS = "tests/e2e"
#: The @smoke tests the smoke's one job of a light run takes: as many as each job of the merge queue's four.
SMOKE_BUDGET = 9


def tests_in(root: Path, paths: Iterable[str]) -> int:
    files = [file for path in paths
             for file in ([root / path] if (root / path).is_file() else (root / path).rglob("test_*.py"))]
    return sum(len(TEST.findall(file.read_text(encoding="utf-8"))) for file in files)


def tests_of(root: Path, roots: tuple[str, ...], path: str) -> set[str]:
    """The tests of the Hub's suite for a file outside the apps: itself when it is a test module, those that read it and
    those named after it."""
    own = {path} if TEST_MODULE.fullmatch(Path(path).name) else set()
    named = {str(test) for test in named_tests(Path(path))} if path.endswith(".py") else set()
    return {test for test in own | named | read_by(path) if test.split("/")[0] in roots and (root / test).is_file()}


def chosen(root: Path, changed: list[str]) -> set[str]:
    """The apps' folders and the test files of the light run."""
    if not changed:
        return set()
    roots, graph = testpaths(root), app_graph(root)
    apps = {app for path in changed if (app := app_of(path)) in graph}
    outside = [path for path in changed if app_of(path) not in graph]
    paths = {f"{APPS}/{app}" for app in apps}
    paths |= {str(path.relative_to(root)) for path in (root / "tests").glob("test_guardrails*.py")}
    unnamed = []
    for path in outside:
        tests = tests_of(root, roots, path) | contracts(root, [path])
        paths |= tests
        if not tests and not FRONTEND.fullmatch(path):
            unnamed.append(path)
    if unnamed:
        say("notice", f"no test is named after {', '.join(unnamed)}: the merge queue runs the whole suite on it")
    paths |= contracts(root, changed)
    extras = [{f"{APPS}/{app}" for app in affected(apps, graph)}]
    if any(FRONTEND.fullmatch(path) for path in outside):
        extras.append(frontend_tests(root, roots))
    for extra in extras:
        paths = with_room(root, paths, extra - paths)
    return paths


def contracts(root: Path, changed: list[str]) -> set[str]:
    """The tests that hold a closed list of what the branch changes (CONTRACTS)."""
    return {test for pattern, test in CONTRACTS
            if any(pattern.fullmatch(path) for path in changed) and (root / test).is_file()}


def with_room(root: Path, paths: set[str], extra: set[str]) -> set[str]:
    if tests_in(root, paths | extra) <= BUDGET:
        return paths | extra
    say("notice", f"left to the merge queue, as they do not fit a light run: {', '.join(sorted(extra))}")
    return paths


def smoke_of(root: Path, app: str) -> dict[str, int]:
    """The specs named after the app (sale-pos.spec.ts for sale) that hold @smoke tests, with how many."""
    named = app.replace("_", "-")
    specs = sorted(spec for spec in (root / SPECS).glob("*.spec.ts") if spec.name.startswith((f"{named}-", f"{named}.")))
    counts = {str(spec.relative_to(root)): spec.read_text(encoding="utf-8").count("@smoke") for spec in specs}
    return {spec: count for spec, count in counts.items() if count}


def smoke_specs(root: Path, changed: list[str]) -> list[str]:
    """The @smoke specs named after the apps whose screens the branch changes, app by app while they fit one job."""
    drawn = [path for path in changed if not FRONTEND_TEST.fullmatch(path)]
    if shared := [path for path in drawn if FRONTEND.fullmatch(path)]:
        say("notice", f"{', '.join(shared)} may change every screen: the merge queue runs the whole browser smoke")
    specs, room = [], SMOKE_BUDGET
    for app in sorted({found[1] for path in drawn if (found := SCREEN.fullmatch(path))}):
        own = smoke_of(root, app)
        if sum(own.values()) > room:
            say("notice", f"left to the merge queue, as they do not fit the smoke of a light run: {', '.join(own)}")
            continue
        specs, room = [*specs, *own], room - sum(own.values())
    if specs:
        say("notice", f"the browser smoke of a light run: {', '.join(specs)}")
    return specs


def shards(root: Path, paths: set[str]) -> list[int]:
    if not paths:
        return []
    return list(range(1, min(MOST_SHARDS, -(-tests_in(root, paths) // PER_SHARD) or 1) + 1))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", required=True, help="the ref the branch is compared with")
    parser.add_argument("--shards", type=int, required=True, help="how many shards the whole suite runs in")
    args = parser.parse_args(argv)
    root = Path.cwd()
    changed = changed_files(root, args.base)
    try:
        paths = chosen(root, changed)
        jobs = shards(root, paths)
        say("notice", f"a light run: {', '.join(sorted(paths)) or 'the branch changes nothing, so no test runs'}")
    except (OSError, ValueError) as error:
        say("warning", f"the tests close to the change could not be worked out ({error}): pytest runs the whole suite")
        paths, jobs = set(), list(range(1, args.shards + 1))
    roots = testpaths(root)
    print(f"paths={' '.join(sorted(paths))}")
    print(f"shards={json.dumps(jobs)}")
    print(f"frontend={json.dumps(any(not server_only(path, roots) for path in changed))}")
    print(f"smoke={' '.join(smoke_specs(root, changed))}")


if __name__ == "__main__":
    main()
