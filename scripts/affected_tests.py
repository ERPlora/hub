"""Which part of the Hub's pytest suite a branch runs in CI, and in how many shards (.github/workflows/test.yml).

    python3 scripts/affected_tests.py --base <ref> --shards <shards of the whole suite>

A change inside apps/<id>/ runs the tests of that app and of the apps that depend on them: the ones that require it,
through every app in between, and the ones whose files import any of those, because tests import other apps' models and
helpers beyond what their app requires. Outside the apps, a test module runs itself, unless another file imports it as a
helper, and a file only some tests read (READ_BY) runs those tests. A change to any app also runs the tests that walk
every app at once, the checks that sweep every app's operations, models, routes or files: outside the apps by their own
code or a helper of a tests folder they import (EVERY_APP), inside them by an app's code they call. A change to the
frontend outside the apps (FRONTEND), which pytest only reads as files, runs the tests whose own code, or a helper of a
tests folder they import, names the frontend (NAMES_FRONTEND). Any other change runs the whole suite, and so does a
branch whose changes cannot be worked out, with a warning that says why. main, pre and the merge queue run the whole
suite: they give no base.

The frontend jobs (lint, typecheck and the build in one, Vitest in shards) and the browser smoke run on every branch but
one that changes only the server's own files (SERVER_ONLY), none of which the frontend reads (FRONTEND_READS); the merge
queue runs them all.

It writes the selection job's outputs to stdout: ``paths``, the apps' folders and the test files pytest runs (empty for
the whole suite), ``shards``, the JSON list of the python job's matrix: the whole suite's shards, but never more than the
test files selected, and ``frontend``, true when the frontend jobs and the smoke run. What it decided goes to the run's
log as annotations.
"""

import argparse
import ast
import configparser
import functools
import json
import re
import subprocess
import sys
from collections.abc import Callable, Iterable
from pathlib import Path

APPS = "apps"
IMPORT = re.compile(r"^\s*(?:from|import)\s+apps\.(\w+)", re.MULTILINE)
#: pytest's default names of a test module.
TEST_MODULE = re.compile(r"test_\w*\.py|\w+_test\.py")
#: What a test reads when it walks every app at once, by the dotted name its code reaches it by: live's registry of
#: every app's operations and its list of every app, Django's registry of every app and model, the API every app adds
#: its routes to and the apps the Hub installs.
EVERY_APP = (
    "live.operations.registry", "live.meta.all_live_app_configs", "django.apps.apps.get_app_configs",
    "django.apps.apps.get_models", "config.api.api", "django.conf.settings.INSTALLED_APPS",
)
#: The calls that walk a folder: every app's, when the code names the apps' folder.
WALK = frozenset({"glob", "rglob", "iterdir", "walk"})
#: What a module's text holds when its code may walk every app: a collection's name or a walk of a folder.
NAMES_EVERY_APP = re.compile(rf"\b(?:{'|'.join(sorted({name.rpartition('.')[2] for name in EVERY_APP} | WALK))})\b")
#: The files outside the apps' code that only some tests read, by a pattern of their path, with the tests that read them.
READ_BY = (
    (re.compile(r"\.file-size-allow"), ("tests/test_guardrails_size.py",)),
    # pytest collects nothing in tests/e2e: Playwright runs its specs, in the job smoke, and Vitest its unit tests. Its
    # qa/ holds the assistant's probes, which the assistant tests of every app read: a change there runs the whole suite.
    (re.compile(r"tests/e2e/(?!qa/).+\.ts"), (
        "tests/test_guardrails_lint.py", "tests/test_guardrails_size.py", "tests/test_no_internal_references.py",
    )),
    # base's and every app's, in either language.
    (re.compile(r"(?:base|apps/\w+)/WORKBOOK(?:\.[a-z]{2})?\.md"), (
        "base/tests/test_api_help.py", "base/tests/test_catalog_app_registry.py",
        "base/tests/test_catalog_verticals.py", "base/tests/test_catalog_workbooks.py",
        "base/tests/test_platform_screens.py", "base/tests/test_qa_assistant.py",
        "base/tests/test_queries_app_help.py", "base/tests/test_register_apps.py", "base/tests/test_routers.py",
        "base/tests/test_translate_workbooks.py", "base/tests/test_workbooks_scheduled_tasks.py",
        "tests/test_help_videos.py", "tests/test_help_workbooks.py", "tests/test_no_internal_references.py",
        "tests/test_qa_coverage.py", "tests/test_workbook_only_useful.py", "tests/test_workbook_page_quotes.py",
        "tests/test_workbook_translations.py",
    )),
    # Every test module of pytest's testpaths outside the apps: tests/test_affected_tests.py checks that the
    # selection chooses each one whose code walks every app, also the one the branch adds.
    (re.compile(rf"(?:base|config|control|shared|tests)/(?:\w+/)*(?:{TEST_MODULE.pattern})"), (
        "tests/test_affected_tests.py",
    )),
    # The QA journeys and their order, which the coverage of the flows and the assistant's QA report walk.
    (re.compile(r"qa/(?:journeys/.+\.md|journey-order\.txt)"), (
        "base/tests/test_qa_assistant.py", "tests/test_qa_coverage.py",
    )),
)
#: The frontend outside the apps' folders, which pytest's tests only read as files: base's, the shell's but its
#: generated/ (the server reads it, but for operation-types/, which only the pages do), @erplora/ui and ESLint's files.
FRONTEND = re.compile(r"packages/ui|(?:base/)?frontend/(?!generated/(?!operation-types/)).+|eslint[^/]*")
#: How a test names the frontend in its strings: a frontend folder or a path under one, a file of the frontend,
#: @erplora/ui, ESLint's files or git's list or search of the repository's files. Inside an app only @erplora/ui and
#: base's frontend count: a frontend folder there is the app's own, which runs when the app changes. @erplora/ui by its
#: two folders, packages and ui, counts everywhere.
NAMES_FRONTEND = re.compile(r"(?:.+/)?frontend(?:/.*)?|.*packages/ui.*|.+\.(?:vue|tsx?|scss)|.*eslint.*|ls-files|grep")
NAMES_SHARED_FRONTEND = re.compile(r".*(?:packages/ui|base/frontend).*")
#: The server's own files besides its Python where pytest looks for tests: Django's catalogs and the WORKBOOKs.
SERVER_ONLY = re.compile(r"(?:.+/)?locale/.+\.(?:po|mo)|(?:base|apps/\w+)/WORKBOOK(?:\.[a-z]{2})?\.md")
#: The server's files the frontend jobs read all the same, by a pattern of their path, with the Vitest tests that read
#: them: a change to one runs the frontend jobs and the smoke.
FRONTEND_READS = (
    # The menu and the icons each app names.
    (re.compile(r"apps/\w+/apps\.py"), ("frontend/icons.test.ts", "base/frontend/__tests__/app-menu.test.ts")),
    # The icons base names in its Python, but in its tests.
    (re.compile(r"base/(?!(?:.+/)?(?:tests|frontend)/).+\.py"), ("frontend/icons.test.ts",)),
    # The settings, and the modules that read the keys of the e2e's .env.
    (re.compile(r"config/(?!tests/).+\.py|apps/(?:flow/vault|redsys/signing_key|verifactu/certificates)\.py"),
     ("tests/e2e/fernet-keys.test.ts",)),
    # The lead of a reservation, which the clock of the e2e's Tables specs mirrors.
    (re.compile(r"apps/table/queries/floor\.py"), ("tests/e2e/table-clock.test.ts",)),
)
FRONTEND_TITLE = "Frontend and browser smoke"
Graph = dict[str, tuple[set[str], set[str]]]
#: What a test's code is looked at for, from the module's path, its code and the names its imports bind.
Reach = Callable[[str, list[ast.AST], dict[str, str]], bool]
DEFINITION = ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef
#: The code of a module outside its functions and classes, which runs when anything is imported from it.
MODULE_LEVEL = "*"
#: A module of a tests folder as the selection reads it: each of its pieces (its functions and classes by name, and its
#: module-level code), with whether its code, with what it names of the module, reaches what ``reach`` looks for and the
#: names that code uses; and each name the module imports, with where it may come from (``imported``).
Helper = tuple[dict[str, tuple[bool, set[str]]], dict[str, set[tuple[str, str]]]]


class WholeSuite(Exception):
    """A change the selection cannot narrow, with the level of its annotation and why."""

    def __init__(self, level: str, reason: str) -> None:
        super().__init__(reason)
        self.level = level


def say(level: str, message: str, title: str = "Tests pytest runs") -> None:
    print(f"::{level} title={title}::{message}", file=sys.stderr)


def git(root: Path, *args: str) -> str:
    done = subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, check=False)
    if done.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {done.stderr.strip() or f'exit {done.returncode}'}")
    return done.stdout


def changed_files(root: Path, base: str) -> list[str]:
    """Every file the branch changed since it left base; a moved file counts at its old path and at its new one."""
    point = git(root, "merge-base", "HEAD", base).strip()
    return [path for path in git(root, "diff", "--name-only", "--no-renames", "-z", point, "HEAD").split("\0") if path]


def requires(source: str, filename: str) -> set[str]:
    """The apps an apps.py lists in its AppConfig's ``requires``: none when it lists none."""
    try:
        for node in ast.walk(ast.parse(source, filename=filename)):
            if isinstance(node, ast.Assign) and [getattr(target, "id", None) for target in node.targets] == ["requires"]:
                return set(ast.literal_eval(node.value))
    except (SyntaxError, ValueError) as error:
        raise ValueError(f"{filename}: {error}") from error
    return set()


def imports(folder: Path) -> set[str]:
    """The other apps that any Python file of the app's folder imports, its tests included."""
    found = {name for path in folder.rglob("*.py") for name in IMPORT.findall(path.read_text(encoding="utf-8"))}
    return found - {folder.name}


def app_graph(root: Path) -> Graph:
    """Each app, by its folder's name, with the apps it requires and the other apps its files import."""
    graph = {}
    for config in sorted((root / APPS).glob("*/apps.py")):
        name = config.parent.name
        graph[name] = (requires(config.read_text(encoding="utf-8"), f"{APPS}/{name}/apps.py"), imports(config.parent))
    return graph


def affected(changed: set[str], graph: Graph) -> set[str]:
    """The changed apps, every app that requires one of them through any chain, and the apps that import any of those.

    An app's own code only imports the apps it requires, so a change reaches another app's code through requires. Tests
    import other apps' models and helpers as well, so the apps whose files import a reached app run too.
    """
    reached = set(changed)
    while more := {app for app, (needs, _) in graph.items() if needs & reached} - reached:
        reached |= more
    return reached | {app for app, (_, used) in graph.items() if used & reached}


def app_of(path: str) -> str | None:
    parts = path.split("/")
    return parts[1] if len(parts) > 2 and parts[0] == APPS else None


def testpaths(root: Path) -> tuple[str, ...]:
    ini = configparser.ConfigParser(interpolation=None)
    ini.read(root / "pytest.ini")
    return tuple(ini["pytest"]["testpaths"].split())


def read_by(path: str) -> set[str]:
    """The tests that read path, when it is one of the files only some tests read (READ_BY), and none otherwise."""
    return {test for pattern, names in READ_BY if pattern.fullmatch(path) for test in names}


def readers(root: Path, path: str) -> set[str]:
    """``read_by``; the whole suite when one of those tests does not exist."""
    tests = read_by(path)
    missing = sorted(test for test in tests if not (root / test).is_file())
    if missing:
        raise WholeSuite("warning", f"{missing[0]}, which reads {path}, does not exist")
    return tests


@functools.cache
def python_files(root: Path, roots: tuple[str, ...]) -> tuple[tuple[str, str], ...]:
    """Every Python file of pytest's testpaths, by its path, with its text."""
    return tuple((str(path.relative_to(root)), path.read_text(encoding="utf-8"))
                 for folder in roots for path in sorted((root / folder).rglob("*.py")))


def importer(root: Path, roots: tuple[str, ...], module: str) -> str | None:
    """A Python file of pytest's testpaths whose imports name the test module, by its package's path or by itself."""
    imports = re.compile(rf"^\s*(?:from|import)\s[^\n]*\b{re.escape(Path(module).stem)}\b", re.MULTILINE)
    return next((path for path, text in python_files(root, roots) if path != module and imports.search(text)), None)


def own_tests(root: Path, roots: tuple[str, ...], path: str) -> set[str] | None:
    """A test module outside the apps runs itself (nothing once removed); None when path is not one."""
    if not TEST_MODULE.fullmatch(Path(path).name) or path.split("/")[0] not in set(roots) - {APPS}:
        return None
    if user := importer(root, roots, path):
        raise WholeSuite("notice", f"{path} is a test module that {user} imports, as a helper")
    return {path} if (root / path).is_file() else set()


def imported_names(nodes: list[ast.AST]) -> dict[str, str]:
    """The names a module's imports bind, each with the dotted name of what it stands for."""
    names = {}
    for node in nodes:
        if isinstance(node, ast.Import):
            for alias in node.names:
                bound = alias.name if alias.asname else alias.name.partition(".")[0]
                names[alias.asname or bound] = bound
        elif isinstance(node, ast.ImportFrom) and node.module and not node.level:
            names.update((alias.asname or alias.name, f"{node.module}.{alias.name}") for alias in node.names)
    return names


def dotted(node: ast.AST, names: dict[str, str]) -> str | None:
    """The dotted name a name or an attribute of the code stands for, when it starts at an import."""
    if isinstance(node, ast.Name):
        return names.get(node.id)
    if isinstance(node, ast.Attribute) and (owner := dotted(node.value, names)):
        return f"{owner}.{node.attr}"
    return None


def walks_the_apps_folder(nodes: list[ast.AST]) -> bool:
    """Whether the code names the apps' folder, alone or in a pattern under it, and walks a folder."""
    named = any(isinstance(node, ast.Constant) and isinstance(node.value, str)
                and (node.value == APPS or node.value.startswith(f"{APPS}/")) for node in nodes)
    return named and any(isinstance(node, ast.Attribute) and node.attr in WALK for node in nodes)


@functools.cache
def parsed(source: str, filename: str) -> ast.Module:
    try:
        return ast.parse(source, filename=filename)
    except SyntaxError as error:
        raise ValueError(f"{filename}: {error}") from error


def walks_every_app(path: str, nodes: list[ast.AST], names: dict[str, str], among: Iterable[str] = EVERY_APP) -> bool:
    """Whether code reads one of ``among``, by default the collections of every app, or walks the apps' folder."""
    reached = {dotted(node, names) for node in nodes if isinstance(node, (ast.Name, ast.Attribute))} - {None}
    return not reached.isdisjoint(among) or walks_the_apps_folder(nodes)


def names_the_frontend(path: str, nodes: list[ast.AST], names: dict[str, str]) -> bool:
    """Whether code names the frontend in its strings (NAMES_FRONTEND; inside an app, NAMES_SHARED_FRONTEND)."""
    texts = {node.value for node in nodes if isinstance(node, ast.Constant) and isinstance(node.value, str)}
    pattern = NAMES_SHARED_FRONTEND if app_of(path) else NAMES_FRONTEND
    return {"packages", "ui"} <= texts or any(pattern.fullmatch(text) for text in texts)


def reaches(source: str, filename: str, reach: Reach) -> bool:
    """Whether a module's own code reaches what ``reach`` looks for."""
    nodes = list(ast.walk(parsed(source, filename)))
    return reach(filename, nodes, imported_names(nodes))


def with_what_it_names(node: ast.AST, module: dict[str, ast.AST]) -> list[ast.AST]:
    """A definition's code, and that of the module's constants, functions and classes it names, through any of them in
    between."""
    code, pending, seen = [], [node], {getattr(node, "name", None)}
    while pending:
        own = list(ast.walk(pending.pop()))
        code += own
        named = {child.id for child in own if isinstance(child, ast.Name)} & module.keys() - seen
        seen |= named
        pending += [module[name] for name in sorted(named)]
    return code


def imported_from(node: ast.ImportFrom, filename: str) -> list[Path]:
    """Where ``from <module> import`` may find its module, by its path without .py: ``from a.b`` a/b from the root or,
    since pytest puts a test's folder on the path, beside the importing module; ``from .b`` beside it."""
    parts = node.module.split(".")
    if node.level:
        return [Path(filename).parents[node.level - 1].joinpath(*parts)]
    return [Path(*parts), Path(filename).parent.joinpath(*parts)]


def imported(tree: ast.Module, filename: str) -> dict[str, set[tuple[str, str]]]:
    """Each name a module's ``from ... import`` binds, with the modules it may come from, by path, and its name
    there."""
    bound = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module:
            for alias in node.names:
                sources = {(f"{module}.py", alias.name) for module in imported_from(node, filename)}
                bound.setdefault(alias.asname or alias.name, set()).update(sources)
    return bound


def helper_of(source: str, filename: str, reach: Reach) -> Helper:
    """A module of a tests folder as the selection reads it (``Helper``)."""
    tree = parsed(source, filename)
    names = imported_names(list(ast.walk(tree)))
    definitions = {node.name: node for node in tree.body if isinstance(node, DEFINITION)}
    module = {target.id: node.value for node in tree.body if isinstance(node, ast.Assign)
              for target in node.targets if isinstance(target, ast.Name)} | definitions
    pieces = definitions | {MODULE_LEVEL: ast.Module([node for node in tree.body if not isinstance(node, DEFINITION)])}
    code = {name: with_what_it_names(node, module) for name, node in pieces.items()}
    return ({name: (reach(filename, nodes, names), {node.id for node in nodes if isinstance(node, ast.Name)})
             for name, nodes in code.items()}, imported(tree, filename))


def through_imports(helper: Helper, reaching: dict[str, set[str]]) -> set[str]:
    """The pieces of a helper that use a name it imports from a reaching piece of another helper, or that run one: its
    module-level code runs the module-level code of every module it imports from."""
    own, imports = helper
    found = {bound for bound, sources in imports.items()
             if any(name in reaching.get(path, ()) or MODULE_LEVEL in reaching.get(path, ()) for path, name in sources)}
    runs = any(MODULE_LEVEL in reaching.get(path, ()) for sources in imports.values() for path, _ in sources)
    return {name for name, (_, used) in own.items() if used & found} | ({MODULE_LEVEL} if runs else set())


def reaching_pieces(helpers: dict[str, Helper]) -> dict[str, set[str]]:
    """The pieces of each helper, by its path, that reach what ``reach`` looks for, by their own code or through what
    they import from another helper."""
    reaching = {path: {name for name, (hit, _) in own.items() if hit} for path, (own, _) in helpers.items()}
    while more := {path: new for path, helper in helpers.items()
                   if (new := through_imports(helper, reaching) - reaching[path])}:
        for path, new in more.items():
            reaching[path] |= new
    return reaching


def imports_one_of(source: str, filename: str, reaching: dict[str, set[str]]) -> bool:
    """Whether a module imports a ``reaching`` piece, or anything of a module whose module-level code reaches."""
    return any(name in reaching.get(path, ()) or MODULE_LEVEL in reaching.get(path, ())
               for sources in imported(parsed(source, filename), filename).values() for path, name in sources)


def chosen_tests(files: tuple[tuple[str, str], ...], reach: Reach) -> set[str]:
    """The test modules among files whose own code reaches what ``reach`` looks for, or that import a piece of a tests
    folder that does: a test's helpers are its own code."""
    reaching = reaching_pieces({path: helper_of(text, path, reach) for path, text in files
                                if "tests" in Path(path).parts[:-1]})
    return {path for path, text in files if TEST_MODULE.fullmatch(Path(path).name)
            and (reaches(text, path, reach) or imports_one_of(text, path, reaching))}


def app_walkers(files: tuple[tuple[str, str], ...]) -> list[str]:
    """The apps' own functions and classes that walk every app, as Automations' catalog does, by their dotted name."""
    return [f"{path.removesuffix('.py').removesuffix('/__init__').replace('/', '.')}.{piece}" for path, text in files
            if "tests" not in Path(path).parts[:-1] and NAMES_EVERY_APP.search(text)
            for piece, (hit, _) in helper_of(text, path, walks_every_app)[0].items() if hit]


def every_app_tests(root: Path, roots: tuple[str, ...]) -> set[str]:
    """The test modules outside the apps that walk every app at once (``walks_every_app``), and inside them those whose
    own code uses an app's own code that does (``app_walkers``), from the app it imports: their reads of every app are
    for their app. The platform's code walks every app for its own reasons, and nearly every test imports it."""
    walkers = app_walkers(inside := python_files(root, (APPS,)))
    return (chosen_tests(python_files(root, tuple(folder for folder in roots if folder != APPS)), walks_every_app)
            | {path for path, text in inside if TEST_MODULE.fullmatch(Path(path).name)
               and any(f"{APPS}.{walker.split('.')[1]}" in text for walker in walkers)
               and reaches(text, path, functools.partial(walks_every_app, among=walkers))})


def frontend_tests(root: Path, roots: tuple[str, ...]) -> set[str]:
    """The test modules, inside the apps too, that name the frontend (``names_the_frontend``)."""
    return chosen_tests(python_files(root, roots), names_the_frontend)


def narrowed(root: Path, changed: list[str], graph: Graph) -> tuple[set[str], set[str]]:
    """The apps the branch changes and the tests outside them it runs; WholeSuite when a change reaches further."""
    roots, apps, tests, frontend = testpaths(root), set(), set(), False
    for path in changed:
        read = readers(root, path)
        tests |= read
        if (app := app_of(path)) in graph:
            apps.add(app)
        elif FRONTEND.fullmatch(path):
            frontend = True
        elif (own := own_tests(root, roots, path)) is not None:
            tests |= own
        elif not read:
            raise WholeSuite("notice", f"{path} is not inside an app's folder, a test module, the frontend or a file "
                                       "only some tests read")
    if apps:
        tests |= every_app_tests(root, roots)
    if frontend:
        tests |= frontend_tests(root, roots)
    return apps, tests


def branch_changes(root: Path, base: str) -> list[str] | None:
    """Every file the branch changed since it left base; None, and it says why, without a base or when git fails."""
    if not base:
        say("notice", "no base to compare the branch with: pytest runs the whole suite, and the frontend jobs and the "
                      "browser smoke run")
        return None
    try:
        return changed_files(root, base)
    except (RuntimeError, OSError) as error:
        say("warning", f"what the branch changed since {base} could not be worked out ({error}): pytest runs the whole "
                       "suite, and the frontend jobs and the browser smoke run")
        return None


def selection(root: Path, base: str, changed: list[str] | None) -> list[str]:
    """The apps' folders and the test files the branch runs, none for the whole suite; it says which and why."""
    if changed is None:
        return []
    try:
        graph = app_graph(root)
        apps, tests = narrowed(root, changed, graph) if changed else (set(), set())
    except (OSError, ValueError) as error:
        say("warning", f"what the branch changed since {base} could not be worked out ({error}): "
                       "pytest runs the whole suite")
        return []
    except WholeSuite as whole:
        say(whole.level, f"{whole}: pytest runs the whole suite")
        return []
    paths = sorted({f"{APPS}/{name}" for name in affected(apps, graph)} | tests)
    if not paths:
        say("notice", f"nothing changed since {base} that selects a test: pytest runs the whole suite")
        return []
    say("notice", f"pytest runs only what the branch reaches: {', '.join(paths)}")
    return paths


def server_only(path: str, roots: tuple[str, ...]) -> bool:
    """Whether path is one of the server's own files that the frontend never reads."""
    own = (path.endswith(".py") and path.split("/")[0] in roots) or bool(SERVER_ONLY.fullmatch(path))
    return own and not any(pattern.fullmatch(path) for pattern, _ in FRONTEND_READS)


def reaches_frontend(root: Path, changed: list[str] | None) -> bool:
    """Whether the frontend jobs and the browser smoke run: always, but on a branch that changes only the server's own
    files; it says why."""
    if changed is None:
        return True
    if not changed:
        say("notice", "nothing changed: the frontend jobs and the browser smoke run", FRONTEND_TITLE)
        return True
    roots = testpaths(root)
    reaching = next((path for path in changed if not server_only(path, roots)), None)
    if reaching:
        say("notice", f"{reaching} is not one of the server's own files: the frontend jobs and the browser smoke run",
            FRONTEND_TITLE)
        return True
    say("notice", "the branch changes only the server's own files: the frontend jobs and the browser smoke do not run "
                  "here, and the merge queue runs them", FRONTEND_TITLE)
    return False


def test_files(root: Path, paths: Iterable[str]) -> int:
    return sum(1 if (root / path).is_file() else sum(1 for _ in (root / path).rglob("test_*.py")) for path in paths)


def shard_count(root: Path, paths: list[str], whole: int) -> int:
    """The whole suite's shards, as a few files of the tests that walk every app hold thousands of slow tests; but no
    more than the test files the paths hold, and at least one, because a shard left without a test fails."""
    if not paths:
        return whole
    return max(1, min(whole, test_files(root, paths)))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", required=True, help="the ref the branch is compared with; empty runs the whole suite")
    parser.add_argument("--shards", type=int, required=True, help="how many shards the whole suite runs in")
    args = parser.parse_args(argv)
    root = Path.cwd()
    changed = branch_changes(root, args.base)
    paths = selection(root, args.base, changed)
    print(f"paths={' '.join(paths)}")
    print(f"shards={json.dumps(list(range(1, shard_count(root, paths, args.shards) + 1)))}")
    print(f"frontend={json.dumps(reaches_frontend(root, changed))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
