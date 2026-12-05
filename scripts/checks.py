"""What ``scripts/checks.sh fast [<since>]`` runs before a change is pushed; .githooks/pre-push runs it on every pushed
commit, in a temporary worktree.

1. The guardrail tests of file size, ruff, the import contracts, cognitive complexity and a test named after each module
   the branch adds, the lists that only shrink included: seconds, without the network or a database.
2. What the change touches: what differs from <since>, uncommitted and untracked files included; by default, where HEAD
   left origin/main, or HEAD's parent on origin/main itself (the point the guardrails' exception lists compare with).
   - ESLint on its TypeScript, JavaScript and Vue files, the typecheck when it touches any, and the Vitest tests related
     to them and to its .json files (``frontend_data``).
   - pytest on its test files and on each touched module's ``test_<module>.py``, on the Postgres of compose.yaml, in a
     test database of this checkout's own unless TEST_DB_NAME names one. A touched WORKBOOK runs its module's
     ``test_workbook.py`` and the tests that read every WORKBOOK. The tests of a folder with a pyproject.toml of its
     own (reports_runner/) run with ``uv run --locked`` in that folder, on its own environment.

Every check runs, and any red one fails the command. The whole suite is the CI's (.github/workflows/test.yml).

A tree without what a checkout has and git does not track (the hook's worktree) borrows it from the checkout
CHECKS_DEPENDENCIES_FROM names: every submodule at the commit this tree records, cloned from that checkout's clone of
it, and its node_modules and those of its submodules, as folders of links into that checkout's. Every check then runs
on that checkout's Python environment as it is, which ``uv run`` never syncs with this tree (UV_NO_SYNC), and reads the
image library beside that checkout (CATALOG_DIR) unless the push names one. A frontend check that still lacks
node_modules or packages/ui fails naming it, never skipped.
"""

import argparse
import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

GUARDRAILS = (
    "tests/test_guardrails_size.py",
    "tests/test_guardrails_lint.py",
    "tests/test_guardrails_ruff.py",
    "tests/test_guardrails_complexity.py",
    "tests/test_guardrails_imports.py",
    "tests/test_guardrails_module_tests.py",
)
WORKBOOK = re.compile(r"WORKBOOK(?:\.[a-z]{2})?\.md")
#: The tests that read every WORKBOOK of the repository, run when any of them changes.
EVERY_WORKBOOK_TESTS = (
    "base/tests/test_workbooks_scheduled_tasks.py",
    "tests/test_help_workbooks.py",
    "tests/test_qa_coverage.py",
    "tests/test_workbook_only_useful.py",
    "tests/test_workbook_translations.py",
)
FRONTEND = (".ts", ".vue", ".js", ".mjs")
UI = Path("packages/ui")
#: What the frontend checks need: the file that shows it is there, and how a person gets it.
NEEDED = {
    "node_modules": (Path("node_modules"), "pnpm install"),
    str(UI): (UI / "package.json", "git submodule update --init"),
}
BASE_REF = "origin/main"
LENDER = "CHECKS_DEPENDENCIES_FROM"


def git(*args: str) -> str:
    done = subprocess.run(["git", *args], capture_output=True, text=True, check=False)
    if done.returncode != 0:
        sys.exit(f"checks: git {' '.join(args)} failed: {done.stderr.strip()}")
    return done.stdout


def comparison_point(since: str | None) -> str:
    if since:
        return since
    point = git("merge-base", "HEAD", BASE_REF).strip()
    return point if point != git("rev-parse", "HEAD").strip() else git("rev-parse", "HEAD^").strip()


def touched(point: str) -> list[str]:
    """The files that differ from the point and still exist, untracked ones included."""
    listed = git("diff", "--name-only", "-z", point) + git("ls-files", "--others", "--exclude-standard", "-z")
    return sorted({path for path in listed.split("\0") if Path(path).is_file()})


def named_tests(path: Path) -> list[Path]:
    """Where the module's own tests go, whether they exist yet or not: ``test_<module>.py``, and then
    ``test_<package>_<module>.py`` for a module of a package such as services/, in the tests folder of the nearest
    package that has one. A WORKBOOK in either language is the module's ``test_workbook.py``."""
    stem = "workbook" if WORKBOOK.fullmatch(path.name) else path.stem
    home = next((parent for parent in path.parents if (parent / "tests").is_dir()), Path())
    return list(dict.fromkeys(home / "tests" / name for name in (f"test_{stem}.py", f"test_{path.parent.name}_{stem}.py")))


def tests_of(path: Path) -> list[Path]:
    """The test file itself, or the module's own tests that exist (``named_tests``). A WORKBOOK also runs the tests that
    read every WORKBOOK."""
    if path.name.startswith("test_") and path.suffix == ".py":
        return [path]
    own = [test for test in named_tests(path) if test.is_file()]
    return sorted([*own, *map(Path, EVERY_WORKBOOK_TESTS)] if WORKBOOK.fullmatch(path.name) else own)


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


def mirror(lender: Path, folder: Path) -> None:
    """``folder`` as a directory of links into the lender's: a directory, which the ``node_modules/`` of a .gitignore
    leaves out as it does the lender's, where a link would not be. A link of its own is copied as it is, so that a
    relative one resolves inside this tree: pnpm links the workspace's package as ``@erplora/ui -> ../../packages/ui``,
    and a link to the lender's packages/ui would give the typecheck two copies of its types. Anything else is linked
    whole.
    """
    folder.mkdir()
    for entry in (lender / folder).iterdir():
        if entry.is_symlink():
            (folder / entry.name).symlink_to(os.readlink(entry))
        elif entry.name.startswith("@") and entry.is_dir():
            mirror(lender, folder / entry.name)
        else:
            (folder / entry.name).symlink_to(entry)


def borrow(lender: Path) -> dict[str, str]:
    """Lends the tree what the lender's checkout has and git does not track; the variables every check runs with."""
    recorded = submodules()
    for folder, commit in recorded.items():
        if not any(folder.glob("*")) and (lender / folder / ".git").exists():
            check_out(lender / folder, folder, commit)
    for modules in [Path("node_modules"), *(folder / "node_modules" for folder in recorded)]:
        if not modules.exists() and (lender / modules).is_dir():
            mirror(lender, modules)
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
    related = ["pnpm", "exec", "vitest", "related", "--run", "--passWithNoTests", *code, *data]
    return any([run(step, **lent) for step in (*linted, related)])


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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="scripts/checks.sh", description="The checks a change passes before a push.")
    parser.add_argument("mode", choices=["fast"])
    parser.add_argument("since", nargs="?", help=f"the commit to compare with (default: where HEAD left {BASE_REF})")
    args = parser.parse_args(argv)
    files = touched(comparison_point(args.since))
    frontend = [path for path in files if path.endswith(FRONTEND)]
    data = [path for path in files if frontend_data(path)]
    tests = sorted({test for path in files for test in tests_of(Path(path))})
    # Before every check: a Python test may read packages/ui as much as a frontend one, and a Vitest one run uv.
    lender = os.environ.get(LENDER)
    lent = borrow(Path(lender)) if lender else {}
    failed = run([sys.executable, "-m", "pytest", "-q", "--tb=short", *GUARDRAILS], **lent)
    if frontend or data:
        failed = frontend_failed(frontend, data, lent) or failed
    if tests:
        failed = tests_failed(tests, lent) or failed
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
