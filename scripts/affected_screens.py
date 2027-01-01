"""Which apps' screens the walks of a branch measure in CI (the tests tagged @screens of
tests/e2e/screens-text-fits.spec.ts, windows-text-fits.spec.ts and numbers-in-language.spec.ts, in the job screens of .github/workflows/test.yml), in groups of at most
APPS_PER_JOB apps, one job each, side by side.

    python3 scripts/affected_screens.py --base <ref>

A change to an app's interface (its frontend, its templates and static files, the menu its apps.py names) walks the
screens of that app and of every app whose frontend imports it, through any app in between. A change to what every
screen shares (base's frontend, templates and static files, the shell, @erplora/ui, the build) or to the walk itself
walks every app. Anything else walks nothing: the server's own files, tests, the other specs, the CI. Without a base
(main, pre and the merge queue) it walks nothing either: each branch walked what it changes, and the nightly walks every
app; nor when what the branch changed cannot be worked out, with a warning that says why.

It writes the selection job's output ``screens`` to stdout, the JSON list of the groups, each the apps of one job, space
apart; what it decided goes to the run's log as annotations.
"""

import argparse
import json
import math
import re
import sys
from pathlib import Path

from affected_tests import changed_files

#: How many apps one job walks, their screens and the windows their lists open, so that it ends within its minutes.
APPS_PER_JOB = 6
WALKS = (
    "tests/e2e/screens-text-fits.spec.ts", "tests/e2e/windows-text-fits.spec.ts", "tests/e2e/numbers-in-language.spec.ts",
)
TITLE = "Screens the text walk measures"
#: What every screen shares.
SHARED = re.compile(
    r"(?:base/(?:frontend|templates|static)|frontend|patches)/.+|packages/ui|package\.json"
    r"|pnpm-(?:lock|workspace)\.yaml|vite\.config\.ts"
)
#: An app's interface, with the app's name.
INTERFACE = re.compile(r"apps/(\w+)/(?:(?:frontend|templates|static)/.+|apps\.py)")
#: Tests, which no screen draws.
TEST = re.compile(r"(?:^|/)(?:__tests__|tests)/|\.(?:test|spec)\.ts$")
#: An import of another app's frontend, from inside an app's frontend: '../../../sale/frontend/lib/format'.
FRONTEND_IMPORT = re.compile(r"""['"](?:\.\./)+(\w+)/frontend/""")
#: An import of a module beside the importing one, as the spec imports its helpers: './text-cut'.
LOCAL_IMPORT = re.compile(r"""\bfrom\s+['"]\./([\w.-]+)['"]""")


def say(message: str, level: str = "notice") -> None:
    print(f"::{level} title={TITLE}::{message}", file=sys.stderr)


def hub_apps(root: Path) -> list[str]:
    """Every app of the Hub, base among them, as the walk names them (tests/e2e/journey-screens.ts)."""
    return sorted(["base", *(config.parent.name for config in (root / "apps").glob("*/apps.py"))])


def walk_files(root: Path) -> set[str]:
    """The walks' specs and every module beside them that they import, through any module in between."""
    found, pending = set(), list(WALKS)
    while pending:
        path = pending.pop()
        if path in found or not (root / path).is_file():
            continue
        found.add(path)
        folder = Path(path).parent
        pending += [f"{folder / name}.ts" for name in LOCAL_IMPORT.findall((root / path).read_text(encoding="utf-8"))]
    return found


def frontend_imports(root: Path, app: str) -> set[str]:
    """The other apps whose frontend the app's frontend imports, outside its tests."""
    sources = [path for pattern in ("*.ts", "*.vue") for path in (root / "apps" / app / "frontend").rglob(pattern)
               if not TEST.search(path.relative_to(root).as_posix())]
    return {name for path in sources for name in FRONTEND_IMPORT.findall(path.read_text(encoding="utf-8"))} - {app}


def drawing(root: Path, apps: set[str]) -> set[str]:
    """The apps, and every app whose frontend imports one of them, through any app in between."""
    graph = {app: frontend_imports(root, app) for app in hub_apps(root) if app != "base"}
    reached = set(apps)
    while more := {app for app, used in graph.items() if used & reached} - reached:
        reached |= more
    return reached


def interface_apps(root: Path, changed: list[str]) -> set[str]:
    """The apps whose screens the branch's changes may draw differently; every app when one of them is shared."""
    every, own = hub_apps(root), walk_files(root)
    apps = set()
    for path in changed:
        if path in own or (SHARED.fullmatch(path) and not TEST.search(path)):
            say(f"{path} is shared by every screen or is the walk itself: the walk measures every app")
            return set(every)
        if (found := INTERFACE.fullmatch(path)) and not TEST.search(path):
            apps.add(found.group(1))
    return drawing(root, apps & set(every))


def groups_of(apps: list[str]) -> list[str]:
    """The apps in as few groups as fit APPS_PER_JOB, spread one by one so the groups are even."""
    count = math.ceil(len(apps) / APPS_PER_JOB)
    return [" ".join(apps[index::count]) for index in range(count)]


def screen_groups(root: Path, changed: list[str] | None) -> list[str]:
    """The groups of apps the text walk measures on the branch, each the apps of one job; it says why."""
    if changed is None:
        say("without what the branch changed (no base, as on main, pre and the merge queue), the walk measures no screen "
            "here: the nightly walks every app")
        return []
    apps = sorted(interface_apps(root, changed))
    if not apps:
        say("the branch changes no app's interface nor what every screen shares: the walk measures no screen")
        return []
    say(f"the walk measures the screens of {', '.join(apps)}")
    return groups_of(apps)


def branch_changes(root: Path, base: str) -> list[str] | None:
    """Every file the branch changed since it left base; None without a base or when git fails, and it says why."""
    if not base:
        return None
    try:
        return changed_files(root, base)
    except (RuntimeError, OSError) as error:
        say(f"what the branch changed since {base} could not be worked out ({error})", "warning")
        return None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--base", required=True, help="the ref the branch is compared with; empty walks no screen")
    args = parser.parse_args(argv)
    root = Path.cwd()
    print(f"screens={json.dumps(screen_groups(root, branch_changes(root, args.base)))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
