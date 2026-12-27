"""``scripts/checks.sh fast``: what a change passes before it is pushed (.githooks/pre-push runs it on the pushed commit).

It runs every guardrail test of the tests folder, the lists that only shrink included, without the network or a
database: the ones that need one are left for the CI. Then it checks what the change touches:
ESLint on its TypeScript and Vue files, the typecheck when it touches any, the Vitest tests related to them and to its
.json files (those of the root configure the tools), every Vitest test that walks the folders of the repository unless
the change touches the server's own files alone, and pytest on its test files, on each touched module's
``tests/test_<module>.py`` and, on a change to an app, on the apps' tests that walk every app, on Postgres; a touched
WORKBOOK runs the tests that read the WORKBOOKs. A tree that breaks any of them fails the command, and its output names
the file and the reason.

What the change touches is what differs from the commit the command is given, uncommitted and untracked files included.
Each test here gives it the HEAD of a tree of its own, so that it checks only what the test writes.
"""

import contextlib
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
from collections.abc import Iterator
from pathlib import Path

import pytest
from allow_list_base import comparison_point, git
from test_guardrails_lint import PYTHON
from test_guardrails_ruff import NOQA_MARKERS, family_codes

from scripts import affected_tests

REPO = Path(__file__).resolve().parent.parent
#: The checkout whose submodules and image library a tree without them borrows, and whose node_modules the tree installs
#: as its own: this one, or the one that lends them to the hook's worktree when these tests run there.
LENDER = Path(os.environ.get("CHECKS_DEPENDENCIES_FROM") or REPO)
COMMAND = "scripts/checks.sh"
HELPERS = ("scripts/checks.py", "scripts/affected_tests.py", "scripts/branch_base.py",
           "scripts/no_database.py")
KNOTTY = "".join(
    ["def knotty(a, b, c, d, e):\n"]
    + [f"{'    ' * (depth + 1)}if {name}:\n" for depth, name in enumerate("abcdea")]
    + ["                            return 1\n", "    return 0\n"]
)
BREAKS = {
    "apps/demo/filler.py": "".join(f"# filler {line}\n" for line in range(501)),
    "apps/demo/unused.py": "import os\n",
    # Spelled apart so that this file carries no noqa marker of its own. No other marker names B905, so a branch that
    # removes markers cannot make up for this one.
    "apps/demo/silenced.py": "PAIRS = list(zip([1], [2]))  " + "#" + " noqa: B905\n",
    "apps/demo/knotty.py": KNOTTY,
    "base/crossing.py": "import apps.demo\n\nDEMO = apps.demo\n",
}
REPORTS = {
    "size": "apps/demo/filler.py: 501 lines, over its cap of 500",
    "ruff": "apps/demo/unused.py:1:8: F401",
    "frozen noqa markers": "B905: 1 exceptions, 0 where the branch left origin/main",
    "complexity": "apps/demo/knotty.py::knotty scores 21, over 15",
    "imports": "base.crossing -> apps.demo",
}
PROBE_MODULE = "apps/demo/probe.py"
PROBE_TEST = """from django.db import connection

from apps.demo.probe import ANSWER
from apps.demo.tests.conftest import HUB_DB

pytestmark = HUB_DB


def test_the_answer():
    with connection.cursor() as cursor:
        cursor.execute("SELECT current_database()")
        database = cursor.fetchone()[0]
    assert ANSWER == 42, database
"""
BROKEN_TEST = "def test_broken():\n    assert sum([1]) == 2\n"
PROBE_TS = "apps/demo/frontend/probe.ts"
PROBE_TS_TEST = """import { expect, test } from 'vitest';

import { answer } from './probe';

test('the answer', () => {
  expect(answer).toBe(42);
});
"""
PROBE_JSON = "apps/demo/frontend/probe.json"
PROBE_JSON_TEST = """import { expect, test } from 'vitest';

import probe from './probe.json';

test('the answer', () => {
  expect(probe.answer).toBe(42);
});
"""
# One edit, three faults no other check sees: four parameters (ESLint's max-params), a string where a number is
# declared (the typecheck), and a value the related Vitest test does not expect.
BROKEN_TS = """export const answer: number = 'forty-two';

export function sum(a: number, b: number, c: number, d: number): number {
  return a + b + c + d;
}
"""


def checks(tree: Path, *args: str, database: bool = False, **env: str) -> subprocess.CompletedProcess[str]:
    """The command as the hook runs it: the suite's own pytest settings, test database and image library do not leak
    into it, and, unless it needs one, no database is up."""
    environment = {
        key: value
        for key, value in os.environ.items()
        if not key.startswith("PYTEST_") and key not in {"TEST_DB_NAME", "CHECKS_DEPENDENCIES_FROM", "CATALOG_DIR"}
    }
    environment.update(UV_PROJECT_ENVIRONMENT=sys.prefix, **env)
    if not database:
        environment.update(DB_HOST="127.0.0.1", DB_PORT="1")
    return subprocess.run(
        ["bash", COMMAND, *args], cwd=tree, env=environment, capture_output=True, text=True, timeout=900, check=False
    )


def commit(tree: Path, files: dict[str, str]) -> None:
    for path, text in files.items():
        (tree / path).write_text(text, encoding="utf-8")
    subprocess.run(["git", "add", *files], cwd=tree, check=True)
    subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--no-verify", "--allow-empty"]
        + ["-m", "probe"],
        cwd=tree,
        check=True,
    )


@contextlib.contextmanager
def head_checked_out() -> Iterator[Path]:
    """HEAD in a worktree of its own where the hook checks out a pushed commit, the user's cache folder: pnpm keeps
    one store per disk, and in a tree on a tmpfs /tmp it would run from the one there, which the system clears."""
    cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "hub-pre-push"
    cache.mkdir(parents=True, exist_ok=True)
    scratch = Path(tempfile.mkdtemp(prefix="test-checks.", dir=cache))
    tree = scratch / "tree"
    subprocess.run(["git", "worktree", "add", "--quiet", "--detach", str(tree), "HEAD"], cwd=REPO, check=True)
    try:
        yield tree
    finally:
        subprocess.run(["git", "worktree", "remove", "--force", str(tree)], cwd=REPO, check=True)
        scratch.rmdir()


#: The guardrail tests a tree keeps: what the command checks is told by what they report.
TREE_GUARDS = (
    "test_guardrails_size.py",
    "test_guardrails_lint.py",
    "test_guardrails_ruff.py",
    "test_guardrails_complexity.py",
    "test_guardrails_imports.py",
    "test_guardrails_module_tests.py",
)


def without_the_other_guards(tree: Path) -> dict[str, str]:
    """Removes every other guardrail test of the tree, and returns the tests the command runs on a change to any app
    left blank, and the complexity snapshot without the functions they all had frozen in it. This suite runs those
    tests itself, and inside each test of this file they took the CI a minute each. Blank and not gone: one may be the
    test a new module needs. All of it goes in the tree's commit: left as a change, it would be checked as one."""
    guards = {path.relative_to(tree).as_posix() for path in (tree / "tests").glob("test_guardrails*.py")}
    walkers = load_helper().every_app_walkers(tree) - guards
    gone = [path for path in guards if Path(path).name not in TREE_GUARDS]
    subprocess.run(["git", "rm", "-q", *gone], cwd=tree, check=True)
    snapshot = json.loads((tree / "complexipy-snapshot.json").read_text(encoding="utf-8"))
    kept = [entry for entry in snapshot if entry["path"] not in walkers.union(gone)]
    return {**dict.fromkeys(walkers, ""), "complexipy-snapshot.json": json.dumps(kept, indent=2)}


@pytest.fixture
def head_tree():
    """HEAD checked out on its own, with this checkout's command committed on top, so that what a test adds stays out
    of the suite and the command, told to compare with the tree's HEAD, checks only that: were the command itself
    touched, its own tests would run, and each of them runs the command again. The tree keeps only the guardrail tests
    the command's reports need."""
    with head_checked_out() as tree:
        command = {path: (REPO / path).read_text(encoding="utf-8") for path in (COMMAND, *HELPERS) if (REPO / path).is_file()}
        commit(tree, {**command, **without_the_other_guards(tree)})
        yield tree


#: A guardrail test the command has no list of, and one that needs a database.
PROBE_GUARD = '''from pathlib import Path


def test_probe():
    assert Path("probe.txt").read_text(encoding="utf-8") == "whole"
'''
#: Few guards, which run one after the other, and more than the number from which four workers finish sooner.
FEW_GUARDS = [f"tests/test_guardrails_{name}.py" for name in ("size", "ruff")]
MANY_GUARDS = [f"tests/test_guardrails_{number}.py" for number in range(12)]
DATABASE_GUARD = """import pytest


@pytest.mark.django_db
def test_needs_a_database():
    assert 1 == 1
"""
#: The plugin that leaves out the tests that need a database.
NO_DATABASE = "scripts.no_database"


def test_fast_fails_on_a_change_that_breaks_any_guardrail_test_with_no_database_up(head_tree):
    """Every guardrail test of the tests folder runs, whoever wrote it and whatever the change touched. The ones that
    need a database are left out, because without one they stop on an error instead of on what they check."""
    files = {"probe.txt": "whole\n", "tests/test_guardrails_probe.py": PROBE_GUARD}
    commit(head_tree, {**files, "tests/test_guardrails_database.py": DATABASE_GUARD})
    (head_tree / "probe.txt").write_text("broken\n", encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD")
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert "FAILED tests/test_guardrails_probe.py::test_probe" in output, output[-6000:]
    assert "tests/test_guardrails_database.py::" not in output, output[-6000:]
    # The other guardrail tests of the repository are not run again inside every test of this file, nor on workers
    # whose start costs more than they take.
    assert "test_guardrails_zone.py" not in output, output[-6000:]
    assert "-n 4" not in output, output[-6000:]


def test_every_guardrail_test_of_the_tests_folder_runs_with_four_workers_and_needs_no_database(tmp_path, monkeypatch):
    """Whoever wrote it and whatever the change touched. Many guards run on four workers, as the CI runs its shard:
    one after the other, they take minutes on every push."""
    ran = ran_on(tmp_path, monkeypatch, ["shop/orders.py"], kept=[*MANY_GUARDS, "tests/test_orders.py"])
    assert ran[0] == [sys.executable, "-m", "pytest", "-q", "--tb=short", "-n", "4", *sorted(MANY_GUARDS), "-p", NO_DATABASE]


def test_few_guardrail_tests_run_one_after_the_other(tmp_path, monkeypatch):
    """Starting four workers takes longer than running a few guards, and every test of the command in the CI pays
    for it."""
    ran = ran_on(tmp_path, monkeypatch, ["shop/orders.py"], kept=[*FEW_GUARDS, "tests/test_orders.py"])
    assert ran[0] == [sys.executable, "-m", "pytest", "-q", "--tb=short", *sorted(FEW_GUARDS), "-p", NO_DATABASE]


def test_fast_passes_on_this_tree(head_tree):
    done = checks(head_tree, "fast", "HEAD")
    assert done.returncode == 0, done.stdout[-4000:] + done.stderr[-2000:]


def f401_markers(tree: Path, commit: str) -> int:
    found = git(tree, "grep", "-h", "-o", "-E", NOQA_MARKERS, commit, "--", *PYTHON)
    assert found.returncode == 0, found.stderr
    return family_codes(found.stdout.splitlines())["F401"]


def silenced_imports(tree: Path) -> tuple[str, str]:
    """Unused imports that silence F401 once more than where the branch left origin/main, and how they are reported.
    The markers of a rule are counted over the whole repository, so a branch that removed some may add as many: the
    probe adds those and one more."""
    left, head = f401_markers(tree, comparison_point(tree)), f401_markers(tree, "HEAD")
    planted = max(left - head, 0) + 1
    # Spelled apart so that this file carries no noqa marker of its own.
    text = "".join(f"import os as unused_{line}  " + "#" + " noqa: F401\n" for line in range(planted))
    return text, f"F401: {head + planted} exceptions, {left} where the branch left origin/main"


def test_fast_fails_naming_the_file_and_the_reason_of_every_check(head_tree):
    imports, one_more = silenced_imports(head_tree)
    for path, text in {**BREAKS, "apps/demo/silenced_imports.py": imports}.items():
        (head_tree / path).write_text(text, encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD")
    assert done.returncode == 1, done.stdout[-4000:] + done.stderr[-2000:]
    reports = {**REPORTS, "one more noqa marker of a rule that has some": one_more}
    missing = [check for check, report in reports.items() if report not in done.stdout]
    assert missing == [], done.stdout[-8000:]


def test_fast_runs_the_touched_tests_and_those_of_each_touched_module_on_a_database_of_its_own(head_tree):
    commit(head_tree, {PROBE_MODULE: "ANSWER = 42\n", "apps/demo/tests/test_probe.py": PROBE_TEST})
    (head_tree / PROBE_MODULE).write_text("ANSWER = 41\n", encoding="utf-8")
    (head_tree / "apps/demo/tests/test_broken.py").write_text(BROKEN_TEST, encoding="utf-8")
    # A red guardrail first: every check still runs.
    (head_tree / "apps/demo/unused.py").write_text(BREAKS["apps/demo/unused.py"], encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", database=True)
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert REPORTS["ruff"] in output, output[-6000:]
    assert "FAILED apps/demo/tests/test_probe.py::test_the_answer" in output, output[-6000:]
    assert "FAILED apps/demo/tests/test_broken.py::test_broken" in output, output[-6000:]
    # The database of the run is its own, never the suite's default nor another checkout's.
    assert "AssertionError: test_checks_" in output, output[-6000:]


needs_lent_frontend = pytest.mark.skipif(
    not (LENDER / "node_modules").is_dir() or not (LENDER / "packages/ui/package.json").is_file(),
    reason="needs this checkout's node_modules and packages/ui (pnpm install, git submodule update --init)",
)


@needs_lent_frontend
def test_fast_runs_eslint_the_typecheck_and_the_related_vitest_tests_of_the_touched_frontend_files(head_tree):
    commit(head_tree, {PROBE_TS: "export const answer = 42;\n", "apps/demo/frontend/probe.test.ts": PROBE_TS_TEST})
    (head_tree / PROBE_TS).write_text(BROKEN_TS, encoding="utf-8")
    (head_tree / "apps/demo/unused.py").write_text(BREAKS["apps/demo/unused.py"], encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", CHECKS_DEPENDENCIES_FROM=str(LENDER))
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    reports = {
        "ruff": REPORTS["ruff"],
        "eslint": "max-params",
        "typecheck": f"{PROBE_TS}(1,14): error TS2322",
        "vitest": "FAIL  apps/demo/frontend/probe.test.ts > the answer",
    }
    missing = [check for check, report in reports.items() if report not in output]
    assert missing == [], output[-8000:]


@needs_lent_frontend
def test_a_sound_frontend_change_passes_with_the_borrowed_dependencies(head_tree):
    """The workspace's own package resolves to the tree's packages/ui, never to the lender's: two copies of its types
    would fail the typecheck of files the change never touched."""
    commit(head_tree, {PROBE_TS: "export const answer = 42;\n", "apps/demo/frontend/probe.test.ts": PROBE_TS_TEST})
    (head_tree / PROBE_TS).write_text("export const answer = 6 * 7;\n", encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", CHECKS_DEPENDENCIES_FROM=str(LENDER))
    output = done.stdout + done.stderr
    assert done.returncode == 0, output[-8000:]
    assert f"checks: pnpm exec vitest related --run --passWithNoTests {PROBE_TS}" in output, output[-4000:]


#: A Python test that reads the component library as it loads, as the assistant card's tests read its texts.
READS_UI_TEST = """from pathlib import Path

PACKAGE = (Path(__file__).resolve().parents[3] / "packages/ui/package.json").read_text(encoding="utf-8")


def test_the_library_is_there():
    assert '"name"' in PACKAGE
"""


@needs_lent_frontend
def test_a_python_change_whose_tests_read_the_component_library_passes_with_it_borrowed(head_tree):
    """The tree's packages/ui is an empty submodule: the touched Python tests get it lent, as the frontend checks do."""
    assert not (head_tree / "packages/ui/package.json").exists()  # positive control: the tree lacks it, as the hook's
    (head_tree / "apps/demo/tests/test_reads_ui.py").write_text(READS_UI_TEST, encoding="utf-8")
    # A database of the tree's own: the lender's is the one of the run these tests are in when the hook runs them.
    own = f"test_checks_{hashlib.sha256(bytes(head_tree)).hexdigest()[:6]}"
    done = checks(head_tree, "fast", "HEAD", database=True, CHECKS_DEPENDENCIES_FROM=str(LENDER), TEST_DB_NAME=own)
    output = done.stdout + done.stderr
    assert done.returncode == 0, output[-8000:]
    assert "apps/demo/tests/test_reads_ui.py" in output and "checks: pnpm" not in output, output[-4000:]


#: A Python test that reads the shared image library, as the tests that load a business template do.
READS_CATALOG_TEST = """from pathlib import Path

from django.conf import settings


def test_the_image_library_is_there():
    assert (Path(settings.CATALOG_DIR) / "catalog.json").is_file(), settings.CATALOG_DIR
"""


def test_a_python_change_whose_tests_read_the_image_library_finds_the_one_beside_the_lender(head_tree):
    """The settings look for ERPlora/blueprints beside the repository, and nothing is beside the hook's tree: the touched
    Python tests read the one beside the checkout that lends the tree its dependencies."""
    assert not (head_tree.parent / "blueprints").exists()  # positive control: as beside the hook's tree
    assert (LENDER.parent / "blueprints/img/catalog.json").is_file(), "clone ERPlora/blueprints beside this checkout"
    (head_tree / "apps/demo/tests/test_reads_catalog.py").write_text(READS_CATALOG_TEST, encoding="utf-8")
    own = f"test_checks_{hashlib.sha256(bytes(head_tree)).hexdigest()[:6]}"
    done = checks(head_tree, "fast", "HEAD", database=True, CHECKS_DEPENDENCIES_FROM=str(LENDER), TEST_DB_NAME=own)
    output = done.stdout + done.stderr
    assert done.returncode == 0, output[-8000:]
    assert "apps/demo/tests/test_reads_catalog.py" in output, output[-4000:]


#: A change that runs every check: a frontend file, and a test file. The tree has a guardrail test for the first check.
EVERY_CHECK = ["shop/frontend/probe.ts", "shop/tests/test_orders.py"]
A_GUARD = ["tests/test_guardrails_probe.py"]


def test_every_check_runs_with_what_the_tree_borrowed(tmp_path, monkeypatch):
    """A Vitest test may run ``uv run python`` as much as a Python test may read the image library."""
    monkeypatch.delenv("CATALOG_DIR", raising=False)
    records = recorded(tmp_path, monkeypatch, EVERY_CHECK, lender=tmp_path / "lender", kept=A_GUARD)
    assert len(records) == 5, records
    lent = {"UV_NO_SYNC": "1", "CATALOG_DIR": str(tmp_path / "blueprints/img")}
    assert [command for command, env in records if not lent.items() <= env.items()] == []


def test_a_catalog_dir_the_push_names_wins_over_the_one_beside_the_lender(tmp_path, monkeypatch):
    monkeypatch.setenv("CATALOG_DIR", str(tmp_path / "named"))
    records = recorded(tmp_path, monkeypatch, EVERY_CHECK, lender=tmp_path / "lender")
    assert {env.get("CATALOG_DIR") for _, env in records} == {str(tmp_path / "named")}


@pytest.mark.parametrize("variable", ["CATALOG_DIR", "UV_NO_SYNC"])
def test_a_check_run_in_the_checkout_itself_leaves_the_image_library_to_its_settings(tmp_path, monkeypatch, variable):
    """The checkout's .env may name its own CATALOG_DIR or a bucket, and a variable in the environment wins over it;
    and uv keeps the checkout's own environment in step with it, as it always does there."""
    monkeypatch.delenv("CATALOG_DIR", raising=False)
    records = recorded(tmp_path, monkeypatch, EVERY_CHECK, kept=A_GUARD)
    assert len(records) == 5, records
    assert [env for _, env in records if variable in env] == []


def git_lines(checkout: Path, *args: str) -> list[str]:
    return subprocess.run(["git", *args], cwd=checkout, capture_output=True, text=True, check=True).stdout.splitlines()


def gitlinks(tree: Path) -> dict[Path, str]:
    """The submodules the tree's commit records, each with its commit."""
    staged = (line.split("\t", 1) for line in git_lines(tree, "ls-files", "--stage"))
    return {Path(path): entry.split()[1] for entry, path in staged if entry.startswith("160000 ")}


@pytest.fixture
def borrowed_tree(monkeypatch):
    """HEAD checked out as the hook checks out a pushed commit, its submodules empty, once it has borrowed what this
    checkout lends it; with the variables the checks run with there."""
    with head_checked_out() as tree:
        empty = [folder for folder in gitlinks(tree) if not any((tree / folder).iterdir())]
        assert empty and empty == list(gitlinks(tree)), empty  # positive control: as in the hook's tree
        monkeypatch.chdir(tree)
        monkeypatch.delenv("CATALOG_DIR", raising=False)
        yield tree, load_helper().borrow(LENDER)


def test_the_hook_s_tree_borrows_every_submodule_at_the_commit_it_records(borrowed_tree):
    tree, _ = borrowed_tree
    missing = {}
    for folder, recorded_commit in gitlinks(tree).items():
        files = git_lines(LENDER / folder, "ls-tree", "-r", "--name-only", recorded_commit)
        missing[str(folder)] = [name for name in files if not os.path.lexists(tree / folder / name)][:5]
    assert {folder: names for folder, names in missing.items() if names} == {}


def test_what_the_hook_s_tree_borrows_is_never_a_change_of_its_own(borrowed_tree):
    """As in a checkout, where git stops at each submodule's own repository: the guardrails count what the working tree
    adds, untracked files included, and a lent file counted there is a change the push never makes. ``git status``
    skips the files of a submodule folder that is no repository, and ``git grep --untracked``, which the guardrails
    read, still sees them."""
    tree, _ = borrowed_tree
    assert git_lines(tree, "status", "--porcelain", "--untracked-files=all") == []
    tracked = set(git_lines(tree, "grep", "-l", "-I", "-e", ""))
    assert sorted(set(git_lines(tree, "grep", "--untracked", "-l", "-I", "-e", "")) - tracked)[:5] == []


def node_modules_folders(checkout: Path, tree: Path) -> list[Path]:
    """The node_modules folders of ``checkout`` and of the submodules ``tree`` records, relative to the checkout."""
    return [
        folder / Path(ignored.rstrip("/"))
        for folder in (Path(), *gitlinks(tree))
        for ignored in git_lines(checkout / folder, "ls-files", "--others", "--ignored", "--exclude-standard", "--directory")
        if Path(ignored.rstrip("/")).name == "node_modules"
    ]


@needs_lent_frontend
def test_the_hook_s_tree_has_every_node_modules_folder_of_the_checkout_and_its_submodules(borrowed_tree):
    tree, _ = borrowed_tree
    expected = node_modules_folders(LENDER, tree)
    assert expected, "the checkout has no node_modules: pnpm install"
    assert [folder for folder in expected if not (tree / folder).is_dir()] == []


@needs_lent_frontend
def test_nothing_in_the_hook_s_tree_s_node_modules_resolves_into_the_lender_s_checkout(borrowed_tree):
    """Reached through a link into another checkout, a package resolves to a real path outside the tree, and Vitest
    cannot load the original of a module vitest.setup.ts replaces from there."""
    tree, _ = borrowed_tree
    entries = [
        entry
        for folder in node_modules_folders(LENDER, tree)
        for top in (tree / folder).iterdir()
        for entry in (top.iterdir() if top.name.startswith("@") and top.is_dir() and not top.is_symlink() else [top])
    ]
    assert entries, "the hook's tree has an empty node_modules"
    lender = LENDER.resolve()
    assert sorted(str(entry.relative_to(tree)) for entry in entries if entry.resolve().is_relative_to(lender))[:5] == []


#: A Vitest test that runs in Node and loads @ionic/vue, which vitest.setup.ts replaces with a mock built on the original,
#: as tests/e2e/live-streams.test.ts does through @erplora/ui/sdk.
NODE_PROBE = "apps/demo/frontend/probe-node.test.ts"
NODE_PROBE_TEST = """// @vitest-environment node
import * as ionic from '@ionic/vue';
import { expect, test } from 'vitest';

test('loads the original of a module the setup replaces', () => {
  expect(ionic.IonButton).toBeDefined();
});
"""


@needs_lent_frontend
def test_a_vitest_test_in_node_that_loads_the_original_of_a_mocked_module_passes_in_the_hook_s_tree(borrowed_tree):
    tree, lent = borrowed_tree
    (tree / NODE_PROBE).write_text(NODE_PROBE_TEST, encoding="utf-8")
    done = subprocess.run(
        ["pnpm", "exec", "vitest", "run", NODE_PROBE],
        cwd=tree,
        env={**os.environ, **lent},
        capture_output=True,
        text=True,
        timeout=600,
        check=False,
    )
    output = done.stdout + done.stderr
    assert (done.returncode, "Tests  1 passed (1)" in output) == (0, True), output[-4000:]


def test_uv_run_in_the_hook_s_tree_runs_on_the_lent_environment_as_it_is(borrowed_tree, tmp_path):
    """As a Vitest test runs ``uv run python`` (the WhatsApp Graph stand-in makes its authority so). Syncing the lent
    environment with the tree would point its editable installs at a tree the hook removes: a throwaway environment
    stands in for it, so that a run that syncs cannot spoil this checkout's."""
    tree, lent = borrowed_tree
    environment = tmp_path / "environment"
    subprocess.run([sys.executable, "-m", "venv", "--without-pip", str(environment)], check=True)
    env = {k: v for k, v in os.environ.items() if k not in {"UV_NO_SYNC", "UV_PROJECT_ENVIRONMENT", "VIRTUAL_ENV"}}
    env.update(UV_PROJECT_ENVIRONMENT=str(environment), **lent)
    done = subprocess.run(
        ["uv", "run", "python", "-c", "print('ran')"], cwd=tree, env=env, capture_output=True, text=True, timeout=600
    )
    assert (done.returncode, done.stdout) == (0, "ran\n"), done.stderr[-2000:]
    assert list(environment.glob("lib/python*/site-packages/*")) == []


#: The settings that name a place on disk outside the checkout they are read in, as the image library beside it.
OUTSIDE = """import json
import os
from pathlib import Path

from django.conf import settings

checkout = Path.cwd().resolve()
named = {name: getattr(settings, name) for name in dir(settings) if name.isupper()}
places = {name: Path(value).resolve() for name, value in named.items() if isinstance(value, (str, os.PathLike))}
print(json.dumps({
    name: str(place) for name, place in places.items()
    if os.path.isabs(named[name]) and place.exists() and place.parent != place and not place.is_relative_to(checkout)
}))
"""


def outside(checkout: Path, **env: str) -> dict[str, str]:
    """The settings of ``checkout`` that name a place outside it, as its tests read them."""
    skipped = {"CATALOG_DIR", "CHECKS_DEPENDENCIES_FROM", "TEST_DB_NAME", "UV_NO_SYNC"}
    environment = {k: v for k, v in os.environ.items() if not k.startswith("PYTEST_") and k not in skipped}
    environment.update(DEBUG="True", DJANGO_SETTINGS_MODULE="config.settings_pytest", **env)
    done = subprocess.run(
        [sys.executable, "-c", OUTSIDE], cwd=checkout, env=environment, capture_output=True, text=True, timeout=120
    )
    assert done.returncode == 0, done.stderr[-2000:]
    return json.loads(done.stdout)


def test_every_setting_that_points_outside_the_checkout_points_there_from_the_hook_s_tree_too(borrowed_tree):
    tree, lent = borrowed_tree
    beside = outside(LENDER)
    assert "CATALOG_DIR" in beside, "clone ERPlora/blueprints beside this checkout"  # positive control
    seen = outside(tree, **lent)
    assert {name: seen.get(name) for name in beside} == beside


@needs_lent_frontend
def test_a_change_to_a_json_file_alone_fails_on_the_vitest_tests_that_import_it(head_tree):
    """As a new route in frontend/generated/operations.json that operation-routes.test.ts does not expect."""
    commit(head_tree, {PROBE_JSON: '{ "answer": 42 }\n', "apps/demo/frontend/probe.test.ts": PROBE_JSON_TEST})
    (head_tree / PROBE_JSON).write_text('{ "answer": 41 }\n', encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", CHECKS_DEPENDENCIES_FROM=str(LENDER))
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert f"checks: pnpm exec vitest related --run --passWithNoTests {PROBE_JSON}" in output, output[-6000:]
    assert "FAIL  apps/demo/frontend/probe.test.ts > the answer" in output, output[-6000:]
    assert "checks: pnpm exec eslint" not in output, output[-6000:]


@needs_lent_frontend
def test_a_vue_change_that_breaks_a_vitest_test_reading_the_tree_fails_the_command(head_tree):
    """``vitest related`` finds the tests that import the changed file; the ones that read the repository's files run
    on every change to the frontend, as this one does for a link that opens outside the app."""
    form = head_tree / "apps/demo/frontend/components/ItemForm.vue"
    text = form.read_text(encoding="utf-8")
    link = '<template>\n  <a target="_blank" href="https://example.com">probe</a>'
    assert text.count("<template>") == 1, "the probe replaces the template's opening tag"
    form.write_text(text.replace("<template>", link, 1), encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", CHECKS_DEPENDENCIES_FROM=str(LENDER))
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert "FAIL  frontend/external-links.test.ts" in output, output[-6000:]


FIXES = {"node_modules": "pnpm install", "packages/ui": "git submodule update --init"}


@pytest.mark.parametrize(
    "lent, lacking",
    # The tree installs node_modules of its own when the checkout has some, and pnpm needs the whole workspace for it.
    [((), {"node_modules", "packages/ui"}), (("node_modules",), {"node_modules", "packages/ui"})],
    ids=["nothing", "node-modules-without-the-workspace"],
)
def test_the_frontend_checks_fail_naming_what_the_tree_lacks_and_did_not_borrow(head_tree, tmp_path, lent, lacking):
    checkout = tmp_path / "checkout"
    for folder in lent:
        (checkout / folder).mkdir(parents=True)
    (head_tree / PROBE_TS).write_text("export const answer = 42;\n", encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", CHECKS_DEPENDENCIES_FROM=str(checkout))
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-4000:]
    named = {name for name, fix in FIXES.items() if f"{name}: run {fix}" in output}
    assert named == lacking, output[-4000:]


def test_without_pnpm_the_frontend_checks_name_the_node_modules_the_tree_could_not_install(tmp_path, monkeypatch, capsys):
    """A machine without pnpm, as the CI's Python job: the command names what the tree lacks instead of stopping on a
    traceback."""
    helper = load_helper()
    lender = tmp_path / "checkout"
    (lender / "node_modules").mkdir(parents=True)
    tree = tmp_path / "tree"
    tree.mkdir()
    monkeypatch.chdir(tree)
    monkeypatch.setenv("PATH", str(tmp_path / "no-programs"))
    helper.install(lender)
    assert helper.frontend_failed([PROBE_TS], [], {}) is True
    assert f"node_modules: run {FIXES['node_modules']}" in capsys.readouterr().out


@pytest.mark.parametrize(
    "probe, text",
    [
        ("apps/demo/frontend/Probe.vue", "<template><p>probe</p></template>\n"),
        ("apps/demo/frontend/probe.js", "export const answer = 42;\n"),
        ("apps/demo/frontend/probe.mjs", "export const answer = 42;\n"),
    ],
    ids=["vue", "js", "mjs"],
)
def test_a_touched_vue_or_javascript_file_runs_the_frontend_checks_too(head_tree, probe, text):
    (head_tree / probe).write_text(text, encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD")
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-4000:]
    assert f"node_modules: run {FIXES['node_modules']}" in output, output[-4000:]


def load_helper():
    spec = importlib.util.spec_from_file_location("checks", REPO / HELPERS[0])
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def recorded(
    tmp_path, monkeypatch, files: list[str], lender: Path | None = None, kept: list[str] | dict[str, str] = (), removed=()
) -> list[tuple[list[str], dict]]:
    """The commands the command runs on a tree whose change since HEAD is ``files``, each with the variables it is
    given, recorded instead of run, with the frontend's dependencies in place and ``lender`` lending them, if any.
    ``kept`` are files of the tree the change leaves as they are, but the ``removed`` ones. The tree has the
    repository's pytest.ini, whose test folders tell the server's own files."""
    helper = load_helper()
    tree = tmp_path / "tree"
    tree.mkdir()
    kept = dict.fromkeys(kept, "pass\n") if not isinstance(kept, dict) else kept
    monkeypatch.chdir(tree)
    for variable in [key for key in os.environ if key.startswith("GIT_")] + ["CHECKS_DEPENDENCIES_FROM"]:
        monkeypatch.delenv(variable, raising=False)
    if lender:
        monkeypatch.setenv("CHECKS_DEPENDENCIES_FROM", str(lender))
    subprocess.run(["git", "init", "-q"], check=True)
    (tree / "node_modules").mkdir()
    (tree / "packages/ui").mkdir(parents=True)
    for path in kept:
        (tree / path).parent.mkdir(parents=True, exist_ok=True)
        (tree / path).write_text(kept[path], encoding="utf-8")
    settings = {"packages/ui/package.json": "{}\n", "pytest.ini": (REPO / "pytest.ini").read_text(encoding="utf-8")}
    commit(tree, {**settings, **kept})
    for path in files:
        (tree / path).parent.mkdir(parents=True, exist_ok=True)
        (tree / path).write_text("{}\n", encoding="utf-8")
    for path in removed:
        (tree / path).unlink()
    records = []

    def passing(command: list[str], **env: str) -> bool:
        records.append((command, env))
        return False

    monkeypatch.setattr(helper, "run", passing)
    assert helper.main(["fast", "HEAD"]) == 0
    return records


def ran_on(tmp_path, monkeypatch, files: list[str], kept: list[str] | dict[str, str] = (), removed=()) -> list[list[str]]:
    return [command for command, _ in recorded(tmp_path, monkeypatch, files, kept=kept, removed=removed)]


def given_to(ran: list[list[str]], *program: str) -> set[str] | None:
    """The files given to ``program``, or None when it did not run."""
    commands = [command[len(program) :] for command in ran if command[: len(program)] == list(program)]
    return {arg for arg in commands[0] if not arg.startswith("-")} if commands else None


CODE, LOCALE, ROUTES = "shop/frontend/probe.ts", "shop/frontend/locale/en.json", "frontend/generated/operations.json"


@pytest.mark.parametrize(
    "files, linted, related",
    [
        ([CODE, LOCALE], {CODE}, {CODE, LOCALE}),
        ([ROUTES], None, {ROUTES}),
        (["package.json", "complexipy-snapshot.json"], None, None),
        (["shop/orders.py", "shop/notes.md"], None, None),
    ],
    ids=["with-code", "alone", "the-root-s-tool-configuration", "neither-json-nor-code"],
)
def test_a_json_file_goes_to_the_related_vitest_tests_and_never_to_eslint(tmp_path, monkeypatch, files, linted, related):
    """No linter reads a .json, but a frontend module that imports it has tests that pin what it says. Those of the root
    configure the tools, and Vitest would run its whole suite for package.json."""
    ran = ran_on(tmp_path, monkeypatch, files)
    assert given_to(ran, "pnpm", "exec", "eslint") == linted
    assert (["pnpm", "typecheck"] in ran) == bool(linted)
    assert given_to(ran, "pnpm", "exec", "vitest", "related") == related


READS = "import { readFileSync } from 'node:fs';\n\nexport const first = () => readFileSync('a', 'utf8');\n"
WALKS = "import { readdirSync } from 'node:fs';\n\nexport const apps = () => readdirSync('.');\n"
#: Tests that walk a folder themselves or through helpers that import each other, tests that only read one file, a
#: test that imports a module of the app which walks, a test in a helpers' folder that walks nothing, and one that
#: git ignores.
TREE_TESTS = {
    "shop/frontend/walker.test.ts": WALKS,
    "shop/frontend/through.test.ts": "import { sources } from './__tests__/sources';\n",
    "shop/frontend/__tests__/sources.ts": "export { apps } from '../../testing/tree';\n",
    "shop/testing/tree.ts": WALKS,
    "shop/frontend/cycle.test.ts": "import { a } from './__tests__/a';\n",
    "shop/frontend/__tests__/a.ts": "export { b } from '../../testing/b';\n",
    "shop/testing/b.ts": "export { a } from '../../shop/frontend/__tests__/a';\n",
    "shop/frontend/reader.test.ts": READS,
    "shop/frontend/pages.test.ts": "import { apps } from './pages';\n",
    "shop/frontend/pages.ts": WALKS,
    "shop/frontend/__tests__/plain.test.ts": "export const nothing = 1;\n",
    "tests/e2e/spec.test.ts": WALKS,
    "tests/e2e/scroll.test.ts": "import { specs } from './e2e-sources';\n",
    "tests/e2e/e2e-sources.ts": "import { globSync } from 'node:fs';\n\nexport const specs = () => globSync('*.spec.ts');\n",
    "tests/e2e/journey.test.ts": "const pages = import.meta.glob<T>('../**/*.vue');\n",
    "tests/e2e/reader.test.ts": "import { first } from './e2e-pages';\n",
    "tests/e2e/e2e-pages.ts": READS,
    "tests/e2e/plain.test.ts": READS,
    "frontend/node_modules/pkg/a.test.ts": WALKS,
}
GUARDS = [
    "shop/frontend/through.test.ts",
    "shop/frontend/walker.test.ts",
    "tests/e2e/journey.test.ts",
    "tests/e2e/scroll.test.ts",
    "tests/e2e/spec.test.ts",
]


def test_the_vitest_tests_that_walk_the_folders_of_the_repository_are_the_ones_the_command_always_runs(tmp_path, monkeypatch):
    """A test that walks a folder itself or through the helpers it imports, whoever writes the next one: the helpers
    of a tests folder too, which read every spec for the tests that use them. A module of the app that walks does not
    make its unit tests guards: they import the app's code, so the related tests already run, and a test that reads
    one file reads it for its own sake."""
    helper = load_helper()
    monkeypatch.chdir(tmp_path)
    for path, text in TREE_TESTS.items():
        (tmp_path / path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / path).write_text(text, encoding="utf-8")
    (tmp_path / "frontend/node_modules/pkg/.gitignore").write_text("*\n", encoding="utf-8")
    subprocess.run(["git", "init", "-q"], check=True)
    subprocess.run(["git", "add", "."], check=True)

    assert helper.vitest_guards() == GUARDS


#: A change to the frontend, one to a server file the frontend reads (the icon of an app's menu), and one to the
#: server's own files alone, which the CI's frontend job skips too.
REACHING = {
    "frontend": [CODE],
    "menu": ["apps/expense/apps.py"],
    "server": ["apps/expense/services.py", "apps/expense/locale/es/LC_MESSAGES/django.po"],
}


def test_the_vitest_tests_that_walk_the_repository_run_with_every_change_the_frontend_job_of_the_ci_runs_for(
    tmp_path, monkeypatch
):
    """Beside the tests related to a frontend change, and with a change to a server file they read, as the icons
    frontend/icons.test.ts reads in each apps.py: the CI decides with scripts/affected_tests.py, and before a push the
    same rule. Without a frontend file, nothing is related to the change and nothing is linted."""
    kept = {"shop/frontend/walker.test.ts": WALKS}
    ran = {}
    for name, files in REACHING.items():
        (tmp_path / name).mkdir()
        ran[name] = ran_on(tmp_path / name, monkeypatch, files, kept=kept)
    guards = ["pnpm", "exec", "vitest", "run", "shop/frontend/walker.test.ts"]
    assert guards in ran["frontend"]
    assert given_to(ran["frontend"], "pnpm", "exec", "vitest", "related") == {CODE}
    assert [command for command in ran["menu"] if command[:3] == ["pnpm", "exec", "vitest"]] == [guards]
    assert given_to(ran["menu"], "pnpm", "exec", "eslint") is None
    assert [command for command in ran["server"] if "vitest" in command] == []


def test_by_default_the_change_is_what_differs_from_where_head_left_origin_main(tmp_path, monkeypatch):
    helper = load_helper()
    monkeypatch.chdir(tmp_path)
    for variable in [key for key in os.environ if key.startswith("GIT_") or key == "COMPARE_WITH"]:
        monkeypatch.delenv(variable)
    subprocess.run(["git", "init", "-q"], check=True)
    commit(tmp_path, {"kept.txt": "kept\n", "gone.txt": "gone\n"})
    left = helper.git("rev-parse", "HEAD").strip()
    subprocess.run(["git", "update-ref", "refs/remotes/origin/main", left], check=True)
    commit(tmp_path, {"added.txt": "added\n"})
    (tmp_path / "kept.txt").write_text("2\n", encoding="utf-8")
    (tmp_path / "gone.txt").unlink()
    (tmp_path / "untracked.txt").write_text("1\n", encoding="utf-8")

    assert helper.comparison_point(None) == left
    assert helper.touched(left) == ["added.txt", "kept.txt", "untracked.txt"]

    subprocess.run(["git", "update-ref", "refs/remotes/origin/develop", "HEAD"], check=True)
    commit(tmp_path, {"later.txt": "later\n"})
    assert helper.comparison_point(None) == helper.git("rev-parse", "HEAD^").strip(), "where it left origin/develop"
    subprocess.run(["git", "reset", "-q", "--soft", "HEAD^"], check=True)
    subprocess.run(["git", "update-ref", "-d", "refs/remotes/origin/develop"], check=True)

    subprocess.run(["git", "update-ref", "refs/remotes/origin/main", "HEAD"], check=True)
    assert helper.comparison_point(None) == left, "on origin/main itself, HEAD's parent"

    subprocess.run(["git", "update-ref", "-d", "refs/remotes/origin/main"], check=True)
    with pytest.raises(SystemExit, match="origin/main"):
        helper.comparison_point(None)


def test_a_module_of_a_package_runs_the_tests_named_after_it_and_after_its_package(tmp_path, monkeypatch):
    helper = load_helper()
    monkeypatch.chdir(tmp_path)
    for path in ("shop/services/orders.py", "shop/tests/test_orders.py", "shop/tests/test_services_orders.py"):
        (tmp_path / path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / path).write_text("", encoding="utf-8")

    assert helper.tests_of(Path("shop/services/orders.py")) == [
        Path("shop/tests/test_orders.py"),
        Path("shop/tests/test_services_orders.py"),
    ]


def test_the_tests_of_a_project_of_its_own_run_with_uv_in_that_project(tmp_path, monkeypatch):
    """A folder with a pyproject.toml of its own, such as reports_runner/, brings its own dependencies: its tests run
    in its own environment, never on the Hub's."""
    project = ["runner/pyproject.toml", "runner/code/handler.py", "runner/tests/test_handler.py"]

    ran = ran_on(tmp_path, monkeypatch, [*project, "shop/orders.py", "shop/tests/test_orders.py"], kept=A_GUARD)

    own_project = ["uv", "run", "--directory", "runner", "--locked", "pytest", "-q", "--tb=short"]
    assert [*own_project, "tests/test_handler.py"] in ran
    hub_tests = [command[5:] for command in ran if command[1:3] == ["-m", "pytest"]][1:]
    assert hub_tests == [["shop/tests/test_orders.py"]]


@pytest.mark.parametrize("workbook", ["shop/WORKBOOK.md", "shop/WORKBOOK.en.md"])
def test_a_workbook_runs_its_module_s_own_test(tmp_path, monkeypatch, workbook):
    """The tests that read every WORKBOOK are the CI's to choose (``swept``)."""
    helper = load_helper()
    monkeypatch.chdir(tmp_path)
    for path in (workbook, "shop/tests/test_workbook.py"):
        (tmp_path / path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / path).write_text("", encoding="utf-8")

    assert helper.tests_of(Path(workbook)) == [Path("shop/tests/test_workbook.py")]


#: This command's own tests, which run it again.
OWN_TESTS = "tests/test_checks.py"
README_TEST = "tests/test_readme_operations.py"
#: A test of the tests folder that walks every app through a helper of base's tests.
THROUGH_BASE = "tests/test_live_translations.py"
#: Automations' words of every action and of every datum its editor offers, of any app.
ACTION_WORDS, FIELD_WORDS = "apps/flow/tests/test_action_words.py", "apps/flow/tests/test_field_words.py"


@pytest.mark.parametrize(
    "files, chosen",
    [
        (["apps/inventory/queries.py"], {README_TEST, "tests/test_help_workbooks.py", THROUGH_BASE, ACTION_WORDS}),
        (["apps/inventory/WORKBOOK.md"], {"base/tests/test_api_help.py", "tests/test_workbook_translations.py"}),
        (["apps/inventory/locale/es/LC_MESSAGES/django.po"], {"base/tests/test_locale_quotes.py", "base/tests/test_po.py"}),
        # The CI runs its whole suite for this one, which it cannot narrow.
        (["frontend/generated/operations.json"], {README_TEST, FIELD_WORDS}),
    ],
    ids=["an-app-s-operations", "a-workbook", "a-catalog", "what-the-ci-cannot-narrow"],
)
def test_beyond_the_changed_app_the_command_runs_the_tests_the_ci_chooses_but_base_s_and_its_own(monkeypatch, files, chosen):
    """As scripts/affected_tests.py chooses them for the CI, with no list of the command's own: those that read a file
    the change touches, wherever they are, and those of the tests folder and of the apps that walk every app, which the
    CI runs on a change to any app. Base's that walk every app are left to the CI, and the command's own tests run it
    again."""
    helper = load_helper()
    monkeypatch.chdir(REPO)
    swept = helper.swept(files)
    assert chosen <= swept
    walkers = affected_tests.every_app_tests(REPO, affected_tests.testpaths(REPO))
    assert {test for test in walkers if test.startswith(("tests/", "apps/"))} - {OWN_TESTS} <= swept
    assert OWN_TESTS not in swept
    assert "base/tests/test_assistant.py" not in swept
    assert helper.swept(["tests/e2e/hub.spec.ts"]) == {
        "tests/test_guardrails_lint.py", "tests/test_guardrails_size.py", "tests/test_no_internal_references.py",
    }
    assert helper.swept([]) == set()


WALKER = "from live.operations import registry\n\n\ndef test_it():\n    assert registry\n"
#: An app's code that walks every app, as Automations' catalog does, and that app's test that uses it.
CATALOG = {"apps/flow/apps.py": "", "apps/flow/catalog.py": WALKER.replace("test_it", "names"),
           "apps/flow/tests/test_words.py": "from apps.flow import catalog\n\n\ndef test_words():\n    catalog.names()\n"}


@pytest.mark.parametrize("removed", [[], ["shop/orders.py"]], ids=["written", "removed"])
def test_a_change_to_an_app_runs_the_tests_of_the_tests_folder_and_of_the_apps_that_walk_every_app(
    tmp_path, monkeypatch, removed
):
    """Those of the tests folder without a database, beside the guardrails; those of the apps on the database, as the
    touched tests run: a new operation or field of any app needs its words in Automations. Also when the change removes
    a module of the app."""
    kept = {"apps/shop/apps.py": "", "apps/shop/orders.py": "X = 1\n", "tests/test_walker.py": WALKER, **CATALOG}
    files = [] if removed else ["apps/shop/orders.py"]
    ran = ran_on(tmp_path, monkeypatch, files, kept=kept, removed=[f"apps/{path}" for path in removed])
    assert ran == [
        [sys.executable, "-m", "pytest", "-q", "--tb=short", "tests/test_walker.py", "-p", NO_DATABASE],
        [sys.executable, "-m", "pytest", "-q", "--tb=short", "apps/flow/tests/test_words.py"],
    ]


#: A query of the demo app that its README does not count yet.
NEW_QUERY = """

@operation("demo.item.probe", kind="query", permission="demo.manage", input=ItemStatsIn, output=ItemStatsOut)
def item_probe(ctx: OperationContext, data: ItemStatsIn) -> dict:
    return item_stats(ctx, data)
"""


def test_fast_fails_on_an_operation_its_app_s_readme_does_not_count(head_tree):
    """The CI runs the tests that walk every app on a change to any app, and the command runs those that need no
    database: here, the figures of the «Operaciones» row of each app's README."""
    commit(head_tree, {README_TEST: (REPO / README_TEST).read_text(encoding="utf-8")})
    queries = head_tree / "apps/demo/queries.py"
    queries.write_text(queries.read_text(encoding="utf-8") + NEW_QUERY, encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD")
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert f"FAILED {README_TEST}::test_the_operations_row_counts_what_the_app_has[demo]" in output, output[-6000:]


def test_fast_fails_on_an_operation_automations_has_no_words_for(head_tree):
    """The apps' tests that walk every app through an app's code, which the CI runs on a change to any app, run on the
    database: here, the words of every action the automation editor offers."""
    commit(head_tree, {ACTION_WORDS: (REPO / ACTION_WORDS).read_text(encoding="utf-8")})
    queries = head_tree / "apps/demo/queries.py"
    queries.write_text(queries.read_text(encoding="utf-8") + NEW_QUERY, encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", database=True)
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert f"FAILED {ACTION_WORDS}::test_every_action_the_editor_offers_has_its_words" in output, output[-6000:]


def test_fast_fails_on_a_change_to_a_workbook_alone_that_its_tests_refuse(head_tree):
    """A step that names another flow by its id: the published help refuses it."""
    help_test = "tests/test_help_workbooks.py"
    commit(head_tree, {help_test: (REPO / help_test).read_text(encoding="utf-8")})
    workbook = head_tree / "apps/inventory/WORKBOOK.md"
    text = workbook.read_text(encoding="utf-8")
    workbook.write_text(text.replace("\nPasos:\n1. ", "\nPasos:\n1. As in INVENTORY-F14, ", 1), encoding="utf-8")
    done = checks(head_tree, "fast", "HEAD", database=True)
    output = done.stdout + done.stderr
    assert done.returncode == 1, output[-6000:]
    assert "FAILED tests/test_help_workbooks.py::" in output, output[-6000:]
    assert "has a flow id: 'INVENTORY-F14'" in output, output[-6000:]


UNSEEN = {"apps/demo/unseen.py": "X = 1\n"}
UNSEEN_TEST = {"apps/demo/tests/test_unseen.py": "from apps.demo.unseen import X\n\n\ndef test_x():\n    assert X == 1\n"}


@pytest.mark.parametrize("files, returncode", [(UNSEEN, 1), ({**UNSEEN, **UNSEEN_TEST}, 0)], ids=["alone", "with-test"])
def test_fast_fails_on_a_committed_module_without_a_test_named_after_it(head_tree, files, returncode):
    """However the module was written: a shell redirection or a script never passes through an editor's hook."""
    commit(head_tree, files)
    done = checks(head_tree, "fast", "HEAD")
    output = done.stdout + done.stderr
    assert done.returncode == returncode, output[-6000:]
    named = "apps/demo/unseen.py has no test named after it: apps/demo/tests/test_unseen.py" in output
    assert named == (returncode == 1), output[-6000:]


@pytest.mark.parametrize("args", [(), ("slow",)])
def test_an_unknown_mode_says_which_ones_there_are(args):
    done = checks(REPO, *args)
    assert done.returncode == 2
    assert "fast" in done.stderr
