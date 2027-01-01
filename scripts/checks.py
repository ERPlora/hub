"""What ``scripts/checks.sh fast [<since>]`` runs before a change is pushed; .githooks/pre-push runs it on every pushed
commit, in a temporary worktree.

1. Every guardrail test of the tests folder (``tests/test_guardrails*.py``), whichever file the change touches: they
   read the repository as text, so no test is related to the change. Beside them, the tests the CI chooses for the
   change beyond the changed app's own (scripts/affected_tests.py, ``swept``): those that read a file it touches, those
   that hold a closed list of what it touches (CONTRACTS), as the rules of every catalog's texts, and, on a change to an
   app or to anything the CI cannot narrow, those of the tests folder that walk every app. They run without a network or
   a database, on four workers when they are many: the ones that need a database are skipped (scripts/no_database.py),
   and the CI runs them. Those of the apps that walk every app through an app's code, as the words of every action and
   datum of Automations' editor do, run on the database with the touched tests (2).
2. What the change touches: what differs from <since>, uncommitted and untracked files included; by default, where HEAD
   left origin/develop or origin/main, the nearer, or HEAD's parent on that branch itself (the point the guardrails'
   exception lists compare with, scripts/branch_base.py).
   - ESLint on its TypeScript, JavaScript and Vue files, the typecheck when it touches any, and the Vitest tests related
     to them and to its .json files (``frontend_data``).
   - Every Vitest test that walks the folders of the repository, with any change but one to the server's own files
     alone: the rule the CI's frontend job runs by (scripts/affected_tests.py), since those tests read files no Vitest
     test imports, as the icons each app's apps.py names.
   - pytest on its test files and on each touched module's ``test_<module>.py``, on the Postgres of compose.yaml, in a
     test database of this checkout's own unless TEST_DB_NAME names one. A touched WORKBOOK runs its module's
     ``test_workbook.py``. The tests of a folder with a pyproject.toml of its own (reports_runner/) run with
     ``uv run --locked`` in that folder, on its own environment.

Every check runs, and any red one fails the command. The whole suite is the CI's (.github/workflows/test.yml).

A tree without what a checkout has and git does not track (the hook's worktree) borrows it from the checkout
CHECKS_DEPENDENCIES_FROM names: every submodule at the commit this tree records, cloned from that checkout's clone of
it, and, when that checkout has node_modules, node_modules of its own, installed by pnpm from the machine's store.
Every check then runs on that checkout's Python environment as it is, which ``uv run`` never syncs with this tree
(UV_NO_SYNC), and reads the image library beside that checkout (CATALOG_DIR) unless the push names one. A frontend
check that still lacks node_modules or packages/ui fails naming it, never skipped.
"""

import argparse
import hashlib
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

from scripts.affected_tests import (
    APPS,
    WholeSuite,
    app_graph,
    every_app_tests,
    narrowed,
    read_by,
    server_only,
    testpaths,
)
from scripts.branch_base import MAIN, merge_base

#: How a Vitest test lists the files of a folder, instead of importing them one by one.
WALKS = re.compile(r"readdirSync\(|\breaddir\(|opendir\(|globSync\(|import\.meta\.glob[<(]|\bglob\(|fast-glob|tinyglobby|globby")
IMPORT = re.compile(r"""(?:from|import)\s*\(?\s*['"](\.{1,2}/[^'"]+)['"]""")
#: The folders whose modules only tests import, the e2e's own code included.
HELPERS = ("__tests__", "testing", "tests")
#: The number of guardrail tests from which four workers finish sooner than one after the other. Starting the workers
#: costs more than a few guards take: six files take 8 s alone and 11 s on four workers, fifteen take 27 s and 19 s.
MANY = 10
WORKBOOK = re.compile(r"WORKBOOK(?:\.[a-z]{2})?\.md")
#: The repository's tests folder: the tests that read the repository as a whole.
TESTS = "tests"
#: The files that declare the operations of an app or of the platform: its doors, the schemas they answer with, and the
#: routes and live queries that put them on a screen.
OPERATIONS = re.compile(r"(?:base|apps/\w+)/(?:services|queries|schemas|api\w*|live)(?:/\w+)*\.py")
#: The test that the committed op → route map is the one the API serves (manage.py export_operation_routes).
ROUTE_MAP = "base/tests/test_export_operation_routes.py"
#: The test that the committed types of the operations are the ones the command writes, for the apps with none by hand.
OPERATION_TYPES = "base/tests/test_operation_types.py"
#: The changes no test is named after that a test holding a closed list of them catches, with its path or a pattern of
#: it: the map of every route, which has to be what the API serves; a migration, which the code of before has to
#: survive; the operations of an app or of the platform, whose routes that map names, whose cards' reads need a sample
#: of the data they take, whose answers' closed lists the assistant tells with the names the screens give them, whose
#: descriptions quote no text of the screens in English, whose use on a screen opens them to the assistant, whose
#: commands open to an API key by their verb, whose typed fields say their shape, whose long reads the assistant
#: reads whole and whose types the pages use; and a catalog, whose texts follow the rules of every other's.
CONTRACTS = (
    (re.compile(r"frontend/generated/operations\.json"), ROUTE_MAP),
    (OPERATIONS, ROUTE_MAP),
    (re.compile(r"(?:\w+/)+migrations/\d{4}_\w+\.py"), "base/tests/test_migration_safety.py"),
    (OPERATIONS, "base/tests/test_card_reads.py"),
    (OPERATIONS, "base/tests/test_assistant_screen_names.py"),
    (OPERATIONS, "base/tests/test_assistant_screen_quotes.py"),
    (OPERATIONS, "base/tests/test_assistant_open_by_default.py"),
    (OPERATIONS, "base/tests/test_api_actions.py"),
    (OPERATIONS, "base/tests/test_shapes.py"),
    (OPERATIONS, "base/tests/test_assistant_reads_whole.py"),
    (OPERATIONS, OPERATION_TYPES),
    (re.compile(r"frontend/(?:generated/operation-types/\w+|sdk-types)\.ts|apps/\w+/apps\.py"), OPERATION_TYPES),
    (re.compile(r"(?:base|apps/\w+)/frontend/operations(?:-[\w-]+|/[\w-]+)?\.ts"), OPERATION_TYPES),
    (re.compile(r"(?:\w+/)+locale/.+\.po"), "base/tests/test_locale_*.py"),
    (re.compile(r"(?:\w+/)+locale/.+\.po"), "base/tests/test_po.py"),
)
#: The pytest plugin that leaves out the tests that need a database.
NO_DATABASE = "scripts.no_database"
FRONTEND = (".ts", ".vue", ".js", ".mjs")
UI = Path("packages/ui")
#: What the frontend checks need: the file that shows it is there, and how a person gets it.
NEEDED = {
    "node_modules": (Path("node_modules"), "pnpm install"),
    str(UI): (UI / "package.json", "git submodule update --init"),
}
LENDER = "CHECKS_DEPENDENCIES_FROM"


def git(*args: str) -> str:
    done = subprocess.run(["git", *args], capture_output=True, text=True, check=False)
    if done.returncode != 0:
        sys.exit(f"checks: git {' '.join(args)} failed: {done.stderr.strip()}")
    return done.stdout


def comparison_point(since: str | None) -> str:
    if since:
        return since
    left = merge_base(Path.cwd())
    if left.returncode != 0:
        sys.exit(f"checks: where HEAD left origin/main could not be found: {left.stderr.strip()}")
    point = left.stdout.strip()
    return point if point != git("rev-parse", "HEAD").strip() else git("rev-parse", "HEAD^").strip()


def changed(point: str) -> list[str]:
    """The files that differ from the point, untracked and removed ones included."""
    listed = git("diff", "--name-only", "-z", point) + git("ls-files", "--others", "--exclude-standard", "-z")
    return sorted({path for path in listed.split("\0") if path})


def touched(point: str) -> list[str]:
    """The files that differ from the point and still exist, untracked ones included."""
    return [path for path in changed(point) if Path(path).is_file()]


def named_tests(path: Path) -> list[Path]:
    """Where the module's own tests go, whether they exist yet or not: ``test_<module>.py``, and then
    ``test_<package>_<module>.py`` for a module of a package such as services/, in the tests folder of the nearest
    package that has one. A WORKBOOK in either language is the module's ``test_workbook.py``."""
    stem = "workbook" if WORKBOOK.fullmatch(path.name) else path.stem
    home = next((parent for parent in path.parents if (parent / "tests").is_dir()), Path())
    return list(dict.fromkeys(home / "tests" / name for name in (f"test_{stem}.py", f"test_{path.parent.name}_{stem}.py")))


def tests_of(path: Path) -> list[Path]:
    """The test file itself, or the module's own tests that exist (``named_tests``)."""
    if path.name.startswith("test_") and path.suffix == ".py":
        return [path]
    return [test for test in named_tests(path) if test.is_file()]


def walks_every_app(files: list[str]) -> bool:
    """Whether the CI runs the tests that walk every app for these changes: on a change to an app, and with its whole
    suite on one it cannot narrow (scripts/affected_tests.py)."""
    root = Path.cwd()
    try:
        return bool(narrowed(root, files, app_graph(root))[0])
    except (WholeSuite, OSError, ValueError):
        return True


def every_app_walkers(root: Path) -> set[str]:
    """The tests of the tests folder and of the apps that the CI runs on a change to any app, as it chooses them among
    all of pytest's test folders: some walk every app through a helper of base's tests, others through an app's code."""
    return {test for test in every_app_tests(root, testpaths(root)) if Path(test).parts[0] in {TESTS, APPS}}


def contracts(files: list[str]) -> set[str]:
    """The tests that hold a closed list of what these changes touch (CONTRACTS)."""
    return {test.as_posix() for pattern, tests in CONTRACTS
            if any(pattern.fullmatch(path) for path in files) for test in Path().glob(tests)}


def swept(files: list[str]) -> set[str]:
    """The tests the CI chooses for these changes beyond the changed app's own that this command runs, and with it a
    light run of the CI (scripts/light_tests.py): those that read one of the files (``read_by``), wherever they are,
    those that hold a closed list of what they touch (``contracts``) and, when the CI runs the tests that walk every
    app, those of the tests folder and of the apps. Base's, config's and control's, which walk every app through the
    assistant, the API and the tenancy, take longer than the whole command and stay with the merge queue; so do this
    command's own tests, each of which runs it again."""
    read = {test for path in files for test in read_by(path) if Path(test).is_file()}
    every = every_app_walkers(Path.cwd()) if walks_every_app(files) else set()
    return (read | contracts(files) | every) - {test.as_posix() for test in named_tests(Path("scripts/checks.py"))}


def submodules() -> dict[Path, str]:
    """The submodules the tree records, each with its commit."""
    staged = (entry.split("\t", 1) for entry in git("ls-files", "--stage", "-z").split("\0") if entry)
    return {Path(path): meta.split()[1] for meta, path in staged if meta.startswith("160000 ")}


def check_out(clone: Path, into: Path, commit: str) -> None:
    """``into`` as a clone of ``clone`` at ``commit`` that reads its objects from it: git sees a submodule there, as in
    a checkout, and never its files as a change of this tree's own."""
    found = subprocess.run(["git", "-C", str(clone), "cat-file", "-e", f"{commit}^{{commit}}"], capture_output=True)
    if found.returncode != 0:
        print(f"checks: {clone} lacks {into} at {commit}: run git submodule update there", flush=True)
        return
    git("clone", "--quiet", "--shared", "--no-checkout", str(clone), str(into))
    git("-C", str(into), "checkout", "--quiet", "--detach", commit)


def install(lender: Path) -> None:
    """node_modules of the tree's own, as the lender has, from pnpm's store: a package reached through a link into the
    lender's resolves to a real path outside the tree, where Vitest cannot load the original of a module it mocks."""
    if Path("node_modules").exists() or not (lender / "node_modules").is_dir():
        return
    command = ["pnpm", "install", "--frozen-lockfile", "--prefer-offline"]
    if shutil.which(command[0]) is None:
        print("checks: pnpm is not installed, so the tree has no node_modules of its own", flush=True)
        return
    done = subprocess.run(command, capture_output=True, text=True, check=False)
    if done.returncode != 0:
        print(f"checks: {' '.join(command)} failed:\n{done.stdout}{done.stderr}", flush=True)


def borrow(lender: Path) -> dict[str, str]:
    """Lends the tree what the lender's checkout has and git does not track; the variables every check runs with."""
    for folder, commit in submodules().items():
        if not any(folder.glob("*")) and (lender / folder / ".git").exists():
            check_out(lender / folder, folder, commit)
    # After the submodules: pnpm installs the whole workspace, packages/ui included.
    install(lender)
    return {
        # Synced with this tree, the lent environment's editable installs would point into a tree the hook removes.
        "UV_NO_SYNC": "1",
        # The settings look for the image library beside the repository (config/settings/web.py), and nothing is
        # beside the hook's tree.
        "CATALOG_DIR": os.environ.get("CATALOG_DIR") or str(lender.resolve().parent / "blueprints" / "img"),
    }


def run(command: list[str], **env: str) -> bool:
    """Runs one check with its output on the terminal; True when it fails."""
    print(f"checks: {' '.join(command)}", flush=True)
    return subprocess.run(command, env={**os.environ, **env}, check=False).returncode != 0


def frontend_data(path: str) -> bool:
    """A .json a frontend module may import: no linter reads it, but the tests related to it pin what it says. Those of
    the root configure the tools, and Vitest would run its whole suite for package.json."""
    return path.endswith(".json") and "/" in path


def frontend_failed(code: list[str], data: list[str], lent: dict[str, str]) -> bool:
    missing = [f"{name}: run {fix}" for name, (shown_by, fix) in NEEDED.items() if not shown_by.exists()]
    if missing:
        print(f"checks: ESLint, the typecheck and Vitest need {'; '.join(missing)}", flush=True)
        return True
    linted = [["pnpm", "exec", "eslint", "--no-warn-ignored", *code], ["pnpm", "typecheck"]] if code else []
    related = [["pnpm", "exec", "vitest", "related", "--run", "--passWithNoTests", *code, *data]] if code or data else []
    guards = vitest_guards()
    guarded = [["pnpm", "exec", "vitest", "run", *guards]] if guards else []
    return any([run(step, **lent) for step in (*linted, *related, *guarded)])


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace") if path.is_file() else ""


def imports_of(path: Path) -> list[Path]:
    """The files a module imports by a relative path, with the extension Node leaves out."""
    found = []
    for spec in IMPORT.findall(read(path)):
        base = Path(os.path.normpath(path.parent / spec))
        found += [file for file in (base, *(base.with_name(base.name + ext) for ext in (".ts", ".js", ".mjs"))) if file.is_file()]
    return found


def is_helper(path: Path) -> bool:
    return not path.name.endswith(".test.ts") and any(folder in HELPERS for folder in path.parts)


def walks_tree(test: Path) -> bool:
    """Whether a Vitest test lists the files of a folder, itself or through a test helper it imports. A module of the
    app that lists them does not count: the tests that import it are related to its changes already."""
    if WALKS.search(read(test)):
        return True
    seen: set[Path] = set()
    pending = [test]
    while pending:
        for path in imports_of(pending.pop()):
            if path not in seen and is_helper(path):
                if WALKS.search(read(path)):
                    return True
                seen.add(path)
                pending.append(path)
    return False


def vitest_guards() -> list[str]:
    """The Vitest tests that walk the folders of the repository: ``vitest related`` never finds them, so they run on
    every change to the frontend."""
    listed = git("ls-files", "-co", "--exclude-standard", "-z", "--", "*.test.ts")
    return sorted(name for name in listed.split("\0") if name and walks_tree(Path(name)))


def project_of(test: Path) -> Path:
    """The uv project a test belongs to: the nearest folder above it with a pyproject.toml of its own, or the Hub."""
    return next((folder for folder in test.parents if (folder / "pyproject.toml").is_file()), Path())


def tests_failed(tests: list[Path], lent: dict[str, str]) -> bool:
    by_project: dict[Path, list[str]] = {}
    for test in tests:
        project = project_of(test)
        by_project.setdefault(project, []).append(str(test.relative_to(project)))
    own = by_project.pop(Path(), [])
    # A project of its own (reports_runner/) has its own dependencies: uv runs its tests in its own environment.
    failed = [
        run(["uv", "run", "--directory", str(project), "--locked", "pytest", "-q", "--tb=short", *paths])
        for project, paths in sorted(by_project.items())
    ]
    if own:
        failed.append(hub_tests_failed([Path(path) for path in own], lent))
    return any(failed)


def hub_tests_failed(tests: list[Path], lent: dict[str, str]) -> bool:
    checkout = Path(os.environ.get(LENDER) or ".").resolve()
    # Short enough for the settings to keep it whole (config/settings/backends.py), and the same for each checkout.
    database = os.environ.get("TEST_DB_NAME") or f"test_checks_{hashlib.sha256(bytes(checkout)).hexdigest()[:6]}"
    return run([sys.executable, "-m", "pytest", "-q", "--tb=short", *map(str, tests)], TEST_DB_NAME=database, **lent)


def repository_failed(chosen: set[str], lent: dict[str, str]) -> bool:
    """Every guardrail test of the tests folder and the ``chosen`` ones. The ones that need a database are skipped:
    without one they stop on an error instead of on what they check, and the CI runs them."""
    tests = sorted({*(path.as_posix() for path in Path(TESTS).glob("test_guardrails*.py")), *chosen})
    if not tests:
        return False
    workers = ["-n", "4"] if len(tests) > MANY else []
    command = [sys.executable, "-m", "pytest", "-q", "--tb=short", *workers, *tests, "-p", NO_DATABASE]
    return run(command, **lent)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="scripts/checks.sh", description="The checks a change passes before a push.")
    parser.add_argument("mode", choices=["fast"])
    parser.add_argument("since", nargs="?", help=f"the commit to compare with (default: where HEAD left {MAIN})")
    args = parser.parse_args(argv)
    point = comparison_point(args.since)
    files = touched(point)
    frontend = [path for path in files if path.endswith(FRONTEND)]
    data = [path for path in files if frontend_data(path)]
    roots = testpaths(Path.cwd())
    reaching = [path for path in files if not server_only(path, roots)]
    own = {test.as_posix() for path in files for test in tests_of(Path(path))}
    chosen = swept(changed(point)) - own
    # The apps' tests open a hub's database: they run with the touched ones, and the rest read the repository as text.
    on_database = {test for test in chosen if Path(test).parts[0] == APPS}
    tests = sorted(Path(test) for test in own | on_database)
    # Before every check: a Python test may read packages/ui as much as a frontend one, and a Vitest one run uv.
    lender = os.environ.get(LENDER)
    lent = borrow(Path(lender)) if lender else {}
    failed = repository_failed(chosen - on_database, lent)
    if reaching:
        failed = frontend_failed(frontend, data, lent) or failed
    if tests:
        failed = tests_failed(tests, lent) or failed
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
