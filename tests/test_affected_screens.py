"""Tests of scripts/affected_screens.py: which apps' screens the text walk of a branch measures in CI, in groups.

Most tests build a small Hub of their own: five apps whose frontends import one another, base's frontend, and the walk's
spec with the modules it imports; a few run the script in it, with real git, as test.yml's selection job runs it. The
last ones read the Hub itself.
"""

import functools
import importlib.util
import json
import math
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "affected_screens.py"
TITLE = "Screens the text walk measures"
#: The small Hub: each app's files, by their path, with what they import.
FILES = {
    "apps/sale/apps.py": "",
    "apps/sale/frontend/lib/format.ts": "export const money = 1;\n",
    "apps/combo/apps.py": "",
    "apps/combo/frontend/pages/Menus.vue": "<script setup>\nimport { money } from '../../../sale/frontend/lib/format';\n</script>\n",
    "apps/table/apps.py": "",
    "apps/table/frontend/pages/Floor.vue": "<script setup>\nimport Menus from '../../../combo/frontend/pages/Menus.vue';\n</script>\n",
    "apps/website/apps.py": "",
    "apps/website/frontend/pages/Editor.vue": "<script setup>\nimport { zone } from '../../../../base/frontend/lib/zone';\n</script>\n",
    "apps/chat/apps.py": "",
    "apps/chat/frontend/pages/Chat.test.ts": "import { money } from '../../../sale/frontend/lib/format';\n",
    "base/frontend/lib/zone.ts": "export const zone = 1;\n",
    "tests/e2e/screens-text-fits.spec.ts": "import { hubApps } from './journey-screens';\nimport type { Cut } from './text-cut';\n",
    "tests/e2e/numbers-in-language.spec.ts": "import { pointedDecimals } from './decimal-points';\n",
    "tests/e2e/decimal-points.ts": "export const pointedDecimals = 1;\n",
    "tests/e2e/journey-screens.ts": "export const hubApps = () => [];\n",
    "tests/e2e/text-cut.ts": "import { shown } from './page-on-view';\nexport type Cut = string;\n",
    "tests/e2e/page-on-view.ts": "export const shown = 1;\n",
    "tests/e2e/sale-pos.spec.ts": "import { shown } from './sale-helpers';\n",
    "tests/e2e/sale-helpers.ts": "export const shown = 1;\n",
}
EVERY_APP = ["base", "chat", "combo", "sale", "table", "website"]
#: What every screen shares, and the walk itself: a change to any of them walks every app.
SHARED = [
    "base/frontend/lib/zone.ts", "base/frontend/locale/es.json", "base/templates/base/spa.html",
    "base/static/base/hub.css", "frontend/main.ts", "packages/ui", "package.json", "pnpm-lock.yaml",
    "pnpm-workspace.yaml", "vite.config.ts", "patches/@ionic__core.patch", "tests/e2e/screens-text-fits.spec.ts",
    "tests/e2e/numbers-in-language.spec.ts", "tests/e2e/decimal-points.ts",
    "tests/e2e/journey-screens.ts", "tests/e2e/page-on-view.ts",
]
#: Each kind of file of an app's interface: its frontend, its texts, its templates and static files, and the menu its
#: apps.py names.
WEBSITE_INTERFACE = [
    "apps/website/frontend/pages/Editor.vue", "apps/website/frontend/locale/es.json",
    "apps/website/templates/website/_topbar.html", "apps/website/static/website/site.css", "apps/website/apps.py",
]
#: Files no screen of the walk draws: the server's own, tests, the other specs and their helpers, the CI, the docs.
NO_SCREEN = [
    "apps/sale/services.py", "apps/sale/locale/es/LC_MESSAGES/django.po", "apps/sale/WORKBOOK.md",
    "apps/sale/tests/test_sale.py", "apps/sale/frontend/pages/Sale.test.ts", "apps/sale/frontend/__tests__/mount.ts",
    "base/frontend/routes.test.ts", "base/frontend/__tests__/app-menu.test.ts", "base/helpers.py",
    "tests/e2e/sale-pos.spec.ts", "tests/e2e/sale-helpers.ts", ".github/workflows/test.yml", "scripts/nightly_e2e.py",
    "tsconfig.json", "README.md",
]


@functools.cache
def script():
    """The script as a module, after the script beside it that it imports, registered under its name."""
    for name in ("affected_tests", "affected_screens"):
        spec = importlib.util.spec_from_file_location(name, SCRIPT.parent / f"{name}.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)
    return module


@pytest.fixture
def hub(tmp_path):
    for path, text in FILES.items():
        (tmp_path / path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / path).write_text(text)
    return tmp_path


def git(repo: Path, *args: str) -> None:
    subprocess.run(
        ["git", "-c", "user.name=ci", "-c", "user.email=ci@example.com", "-c", "commit.gpgsign=false",
         "-c", "core.hooksPath=/dev/null", "-c", "init.defaultBranch=main", *args],
        cwd=repo, check=True, capture_output=True, text=True,
    )


@pytest.fixture
def branch(hub):
    """The small Hub as a repository on branch work, which left origin/main and changed sale's frontend."""
    git(hub, "init", "-q")
    git(hub, "add", "-A")
    git(hub, "commit", "-q", "-m", "main")
    git(hub, "update-ref", "refs/remotes/origin/main", "HEAD")
    git(hub, "switch", "-q", "-c", "work")
    (hub / "apps/sale/frontend/lib/format.ts").write_text("export const money = 2;\n")
    git(hub, "commit", "-qam", "work")
    return hub


def run(repo: Path, base: str) -> tuple[list[str], str]:
    """The groups the script hands to the job screens, as the step's output, and its log."""
    done = subprocess.run([sys.executable, str(SCRIPT), "--base", base], cwd=repo, capture_output=True, text=True,
                          check=False)
    assert done.returncode == 0, done.stderr
    name, _, value = done.stdout.strip().partition("=")
    assert name == "screens", done.stdout
    return json.loads(value), done.stderr


def test_the_script_hands_the_job_the_groups_of_what_the_branch_changed_since_it_left_its_base(branch):
    groups, log = run(branch, "origin/main")
    assert groups == ["combo sale table"]
    assert "combo, sale, table" in log


def test_the_script_hands_no_group_without_a_base_or_when_the_base_cannot_be_found(branch):
    assert run(branch, "")[0] == []
    groups, log = run(branch, "origin/nowhere")
    assert groups == []
    assert "::warning title=Screens the text walk measures::" in log and "origin/nowhere" in log


def walked(groups: list[str]) -> list[str]:
    return sorted(app for group in groups for app in group.split())


def test_a_change_to_an_app_interface_walks_it_and_every_app_whose_frontend_imports_it(hub, capsys):
    assert script().screen_groups(hub, ["apps/sale/frontend/lib/format.ts"]) == ["combo sale table"]
    log = capsys.readouterr().err
    assert f"::notice title={TITLE}::" in log and "combo, sale, table" in log


@pytest.mark.parametrize("path", WEBSITE_INTERFACE)
def test_each_kind_of_file_of_an_app_interface_walks_that_app(hub, path):
    assert script().screen_groups(hub, [path]) == ["website"]


@pytest.mark.parametrize("path", SHARED)
def test_what_every_screen_shares_and_the_walk_itself_walk_every_app(hub, path, capsys):
    assert script().screen_groups(hub, ["apps/website/apps.py", path]) == [" ".join(EVERY_APP)]
    assert path in capsys.readouterr().err


def test_every_app_is_walked_in_groups_of_at_most_the_apps_one_job_walks(hub, monkeypatch):
    monkeypatch.setattr(script(), "APPS_PER_JOB", 4)
    groups = script().screen_groups(hub, ["frontend/main.ts"])
    assert groups == ["base combo table", "chat sale website"]


@pytest.mark.parametrize("path", NO_SCREEN)
def test_what_no_screen_draws_walks_nothing(hub, path, capsys):
    assert script().screen_groups(hub, [path]) == []
    assert "no screen" in capsys.readouterr().err


def test_without_a_base_the_branch_walks_nothing_and_says_the_nightly_walks_every_app(hub, capsys):
    assert script().screen_groups(hub, None) == []
    assert "nightly" in capsys.readouterr().err


def test_an_app_the_branch_removes_is_not_walked(hub):
    assert script().screen_groups(hub, ["apps/gone/frontend/pages/Gone.vue", "apps/gone/apps.py"]) == []


def test_in_the_hub_the_walks_are_their_specs_and_every_module_they_import():
    files = script().walk_files(ROOT)
    assert {"tests/e2e/screens-text-fits.spec.ts", "tests/e2e/journey-screens.ts", "tests/e2e/text-cut.ts",
            "tests/e2e/text-fits-seed.ts", "tests/e2e/text-fits-records.ts",
            "tests/e2e/windows-text-fits.spec.ts", "tests/e2e/text-fits-openers.ts",
            "tests/e2e/numbers-in-language.spec.ts", "tests/e2e/decimal-figures-seed.ts"} <= files
    assert "tests/e2e/sale-pos.spec.ts" not in files
    assert all((ROOT / path).is_file() for path in files)


def test_in_the_hub_a_change_to_the_frontend_of_sale_walks_the_apps_whose_frontend_imports_it():
    apps = walked(script().screen_groups(ROOT, ["apps/sale/frontend/lib/format.ts"]))
    assert {"sale", "tip"} <= set(apps), "Tips draws amounts with sale's frontend"
    assert "base" not in apps


def test_in_the_hub_a_change_every_screen_shares_walks_every_app_in_as_few_jobs_as_fit():
    hub_apps = script().hub_apps(ROOT)
    assert {"base", "sale", "expense", "whatsapp_inbox"} <= set(hub_apps)
    groups = script().screen_groups(ROOT, ["base/frontend/locale/es.json"])
    assert walked(groups) == hub_apps
    assert len(groups) == math.ceil(len(hub_apps) / script().APPS_PER_JOB)
    assert all(len(group.split()) <= script().APPS_PER_JOB for group in groups)
