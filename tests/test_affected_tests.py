"""Tests of scripts/affected_tests.py: which part of the pytest suite a branch runs in CI, and in how many shards.

Each test builds a small repository of its own with real git: a platform folder, five apps that require or import one
another, and a branch that changes some of their files. The script runs in it as test.yml's selection job runs it, and
the test reads what it hands to the python job (the test paths and the shards) and what it says in the log. The last
ones read the Hub itself: every test outside the apps whose code reaches one of the Hub's collections of every app, by
whatever import, is one the script runs when a branch changes an app.
"""

import ast
import functools
import importlib
import importlib.util
import inspect
import json
import subprocess
import sys
import textwrap
from collections.abc import Iterator
from pathlib import Path

import pytest
from django.conf import settings as django_settings
from django.test import override_settings
from django.utils.functional import LazyObject

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "affected_tests.py"
WHOLE_SUITE = {"paths": "", "shards": [1, 2, 3]}
#: The apps of every repository: what each one requires and the other apps its tests import.
APPS = {
    "tax": ([], []),
    "sale": (["tax"], []),
    "table": (["sale"], []),
    "website": ([], []),
    "flow": ([], ["sale"]),
}
PLATFORM_TESTS = 6
A_TEST = "def test_it():\n    pass\n"
#: The Hub's tests that read each kind of file outside the apps only some tests read.
SIZE_TESTS = ["tests/test_guardrails_size.py"]
E2E_TESTS = [
    "tests/test_guardrails_lint.py", "tests/test_guardrails_size.py", "tests/test_no_internal_references.py",
]
WORKBOOK_TESTS = [
    "base/tests/test_api_help.py", "base/tests/test_catalog_app_registry.py", "base/tests/test_catalog_verticals.py",
    "base/tests/test_catalog_workbooks.py", "base/tests/test_platform_screens.py", "base/tests/test_qa_assistant.py",
    "base/tests/test_queries_app_help.py", "base/tests/test_register_apps.py", "base/tests/test_routers.py",
    "base/tests/test_translate_workbooks.py", "base/tests/test_workbooks_scheduled_tasks.py",
    "tests/test_help_videos.py", "tests/test_help_workbooks.py", "tests/test_no_internal_references.py",
    "tests/test_qa_coverage.py", "tests/test_workbook_only_useful.py", "tests/test_workbook_page_quotes.py",
    "tests/test_workbook_translations.py",
]
#: This module, which checks that the selection chooses every test outside the apps that walks every app.
SELECTION_TESTS = ["tests/test_affected_tests.py"]
#: The Hub's tests that read the QA journeys and their order.
QA_TESTS = ["base/tests/test_qa_assistant.py", "tests/test_qa_coverage.py"]
READERS = sorted({*SIZE_TESTS, *E2E_TESTS, *WORKBOOK_TESTS, *SELECTION_TESTS, *QA_TESTS})
#: Tests outside the apps whose own code walks every app at once, each through one of the Hub's collections of them.
EVERY_APP = {
    "operations": "from live.operations import registry\n\n\ndef test_it():\n    assert sorted(registry)\n",
    "operations-among-others-renamed": (
        "from live.operations import (\n    Operation,\n    registry as operations,\n)\n\n\n"
        "def test_it():\n    assert Operation and operations\n"
    ),
    "operations-through-their-module": "import live.operations as ops\n\n\ndef test_it():\n    assert ops.registry\n",
    "operations-inside-a-test": "def test_it():\n    from live.operations import registry\n\n    assert registry\n",
    "app-configs": (
        "from django.apps import apps as django_apps\n\n\ndef test_it():\n    assert django_apps.get_app_configs()\n"
    ),
    "models": "from django.apps import apps\n\n\ndef test_it():\n    assert apps.get_models()\n",
    "live-app-configs": (
        "from live.meta import all_live_app_configs\n\n\ndef test_it():\n    assert all_live_app_configs()\n"
    ),
    "api": "from config.api import api\n\n\ndef test_it():\n    assert api.get_openapi_schema()\n",
    "api-through-its-module": "from config import api\n\n\ndef test_it():\n    assert api.api.urls\n",
    "installed-apps": "from django.conf import settings\n\n\ndef test_it():\n    assert settings.INSTALLED_APPS\n",
    "apps-folder": (
        'from pathlib import Path\n\n\ndef test_it():\n    assert sorted(Path(".").glob("apps/*/WORKBOOK.md"))\n'
    ),
    "apps-folder-by-its-path": (
        'from pathlib import Path\n\nAPPS = Path(__file__).parent.parent / "apps"\n\n\n'
        'def test_it():\n    assert sorted(APPS.rglob("*.py"))\n'
    ),
}
#: Tests outside the apps that read one app or none, though they name some of the same things.
NOT_EVERY_APP = {
    "one-app-config": 'from django.apps import apps\n\n\ndef test_it():\n    assert apps.get_app_config("sale")\n',
    "one-operation": 'from live.operations import get\n\n\ndef test_it():\n    assert get("sale.sale.create")\n',
    "a-registry-of-its-own": "registry = {}\n\n\ndef test_it():\n    assert not registry\n",
    "words-only": '"""It reads the registry, get_app_configs() and INSTALLED_APPS, in words."""\n\n\n' + A_TEST,
    "a-folder-of-its-own": 'def test_it(tmp_path):\n    (tmp_path / "apps" / "sale").mkdir(parents=True)\n',
}
#: The title of what the script says about the frontend job and the browser smoke.
FRONTEND_TITLE = "Frontend and browser smoke"
#: The server's own files: its Python where pytest looks for tests, Django's catalogs and the WORKBOOKs.
SERVER_ONLY = [
    "apps/table/services.py", "apps/sale/migrations/0002_note.py", "apps/sale/tests/test_sale.py",
    "apps/sale/locale/es/LC_MESSAGES/django.po", "apps/sale/locale/es/LC_MESSAGES/django.mo", "apps/sale/WORKBOOK.md",
    "apps/sale/WORKBOOK.en.md", "base/WORKBOOK.md", "base/locale/es/LC_MESSAGES/django.po",
    "base/tests/test_platform_0.py", "base/tests/conftest.py", "base/queries/tests/test_hubs.py",
    "control/models.py", "control/locale/es/LC_MESSAGES/django.po", "config/tests/test_settings.py",
    "shared/money.py", "tests/test_listing.py",
]
#: Files of the frontend, or of the server that the frontend job or the smoke read: each one runs both.
REACHES_THE_FRONTEND = [
    "apps/sale/frontend/pages/SaleList.vue", "apps/sale/frontend/routes.ts", "base/frontend/locale/es.json",
    "frontend/main.ts", "package.json", "pnpm-lock.yaml", "packages/ui", "tests/e2e/sale-pos.spec.ts",
    "tests/e2e/qa/probes/sale.json", "qa/journeys/restaurant.md", "apps/sale/templates/sale/receipt.html",
    "apps/sale/static/sale/receipt.css", ".github/workflows/test.yml", "pyproject.toml", "uv.lock", ".file-size-allow",
    # The server's Python that Vitest reads: each app's menu and icons, the icons base names, the settings and the
    # three modules that read the keys of the e2e's .env.
    "apps/sale/apps.py", "base/helpers.py", "base/services/activation.py", "config/settings/core.py",
    "apps/flow/vault.py", "apps/redsys/signing_key.py", "apps/verifactu/certificates.py",
    # The lead of a reservation, which the clock of the e2e's Tables specs mirrors.
    "apps/table/queries/floor.py",
    # Python outside pytest's testpaths: the smoke's stack, the entry points and the image's checks.
    "scripts/nightly_e2e.py", "manage.py", "conftest.py", "docker/test_image.py",
]
#: The Hub's tests outside the apps that walk every app and that the merge queue saw fail on a branch whose own run had
#: not chosen them.
SEEN_IN_THE_MERGE_QUEUE = [
    "base/tests/test_assistant_reads_whole.py", "base/tests/test_assistant_screen_names.py",
    "tests/test_guardrails_api_descriptions.py",
]
#: The same, of the ones that walk every app through the helpers of another module of a tests folder.
SEEN_THROUGH_A_HELPER = ["base/tests/test_locale_quotes.py", "tests/test_guardrails_validation_messages.py"]
#: The same, inside the apps: the one that walks every app through its app's own code, Automations' catalog of the
#: actions of every app.
SEEN_INSIDE_THE_APPS_IN_THE_MERGE_QUEUE = ["apps/flow/tests/test_action_words.py"]
#: The Hub's tests inside the apps that check something of every app's actions through Automations' catalog.
WALKING_INSIDE_THE_APPS = [
    "apps/flow/tests/test_action_words.py", "apps/flow/tests/test_catalog_twins.py",
    "apps/flow/tests/test_choice_words.py", "apps/flow/tests/test_data_names_apart.py",
    "apps/flow/tests/test_field_words.py", "apps/flow/tests/test_fields_of.py",
    "apps/flow/tests/test_refusal_words.py", "apps/flow/tests/test_step_amounts.py",
]
#: The Hub's tests seen opening a file of the frontend outside the apps in a whole run of the suite, by their own code
#: or through a helper of a tests folder: some through a function that calls another one of its module or of another
#: helper, some through the module-level code of a test module they import from.
SEEN_READING_THE_FRONTEND = [
    "apps/appointment/tests/test_apps.py", "apps/appointment/tests/test_integration_assistant.py",
    "apps/attendance/tests/test_apps.py", "apps/attendance/tests/test_integration_assistant.py",
    "apps/cash_register/tests/test_apps.py", "apps/cash_register/tests/test_integration_assistant.py",
    "apps/combo/tests/test_assistant_card_records.py", "apps/combo/tests/test_integration_assistant.py",
    "apps/customer/tests/test_integration_assistant.py", "apps/demo/tests/test_assistant_card_records.py",
    "apps/email_inbox/tests/test_apps.py", "apps/expense/tests/test_apps.py",
    "apps/flow/tests/test_integration_assistant.py", "apps/inventory/tests/test_apps.py",
    "apps/inventory/tests/test_integration_assistant.py", "apps/invoice/tests/test_integration_assistant.py",
    "apps/kitchen/tests/test_integration_assistant.py", "apps/modifier/tests/test_integration_assistant.py",
    "apps/online_booking/tests/test_integration_assistant.py", "apps/pricing/tests/test_integration_assistant.py",
    "apps/printing/tests/test_apps.py", "apps/printing/tests/test_integration_assistant.py",
    "apps/reservation/tests/test_integration_assistant.py", "apps/sale/tests/test_apps.py",
    "apps/sale/tests/test_integration_assistant.py", "apps/schedule/tests/test_apps.py",
    "apps/schedule/tests/test_integration_assistant.py", "apps/service/tests/test_apps.py",
    "apps/service/tests/test_integration_assistant.py", "apps/staff/tests/test_apps.py",
    "apps/staff/tests/test_integration_assistant.py", "apps/table/tests/test_apps.py",
    "apps/table/tests/test_integration_assistant.py", "apps/task/tests/test_integration_assistant.py",
    "apps/tax/tests/test_apps.py", "apps/tax/tests/test_integration_assistant.py", "apps/tip/tests/test_apps.py",
    "apps/verifactu/tests/test_apps.py", "apps/verifactu/tests/test_assistant_cards.py",
    "apps/verifactu/tests/test_integration_assistant.py", "apps/website/tests/test_assistant_card_records.py",
    "apps/whatsapp_inbox/tests/test_apps.py", "apps/whatsapp_inbox/tests/test_integration_assistant.py",
    "base/tests/test_allergens_screens.py", "base/tests/test_api_health.py", "base/tests/test_assistant.py",
    "base/tests/test_assistant_another_business.py", "base/tests/test_assistant_card_class.py",
    "base/tests/test_assistant_card_devices.py", "base/tests/test_assistant_card_pin_pad.py",
    "base/tests/test_assistant_card_preferences.py", "base/tests/test_assistant_card_values_references.py",
    "base/tests/test_assistant_card_verb_alone.py", "base/tests/test_assistant_screen_quotes.py",
    "base/tests/test_bell.py", "base/tests/test_people.py", "base/tests/test_phone_display.py",
    "base/tests/test_platform_screens.py", "base/tests/test_queries_home.py", "tests/test_guardrails_lint.py",
    "tests/test_guardrails_size.py", "tests/test_guardrails_zone.py", "tests/test_no_internal_references.py",
    "tests/test_workbook_page_quotes.py",
]
#: A helper of a tests folder that walks every app, as base/tests/test_locale_plurals.py walks every app's catalogue.
#: Beside it, a function of the same helper that does not, as the fixtures of base/tenancy/tests/hubs.py beside the
#: tables of every app.
CATALOGUES = (
    'from pathlib import Path\n\n\ndef catalogues():\n    return sorted(Path(".").glob("apps/*/locale/*.mo"))\n\n\n'
    'def one_catalogue():\n    return Path("base/locale/django.mo")\n'
)

#: A helper beside the tests that walks every app through a constant of its module, as tests/python_sources.py does,
#: and a function of it that reads one folder only.
SOURCES = (
    'from pathlib import Path\n\nSOURCE_ROOTS = ("base", "apps")\n\n\n'
    'def production_sources():\n    return [path for root in SOURCE_ROOTS for path in Path(root).rglob("*.py")]\n\n\n'
    'def base_sources():\n    return sorted(Path("base").rglob("*.py"))\n'
)


def git(repo: Path, *args: str) -> str:
    done = subprocess.run(
        ["git", "-c", "user.name=ci", "-c", "user.email=ci@example.com", "-c", "commit.gpgsign=false",
         "-c", "core.hooksPath=/dev/null", "-c", "init.defaultBranch=main", *args],
        cwd=repo, check=True, capture_output=True, text=True,
    )
    return done.stdout


def write(repo: Path, path: str, text: str = "") -> None:
    target = repo / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text)


def app_config(name: str, requires: list[str]) -> str:
    lines = ["from live.meta import LiveAppConfig", "", "", f"class {name.title()}Config(LiveAppConfig):",
             f'    name = "apps.{name}"', '    kind = "app"']
    if requires:
        lines.append(f"    requires = {requires!r}")
    return "\n".join(lines) + "\n"


def build(repo: Path, extra: dict[str, str]) -> Path:
    """A repository on branch work, which has just left origin/main and changes nothing yet; extra are more files of
    main, by their path."""
    git(repo, "init", "-q")
    write(repo, "pytest.ini", "[pytest]\ntestpaths = base apps tests\n")
    write(repo, "pyproject.toml", "[project]\nname = 'hub'\n")
    write(repo, "apps/__init__.py")
    write(repo, "base/helpers.py", "HELP = 1\n")
    for number in range(PLATFORM_TESTS):
        write(repo, f"base/tests/test_platform_{number}.py", A_TEST)
    for name, (requires, imports) in APPS.items():
        write(repo, f"apps/{name}/apps.py", app_config(name, requires))
        write(repo, f"apps/{name}/models.py")
        body = "".join(f"from apps.{other}.models import *\n" for other in imports)
        write(repo, f"apps/{name}/tests/test_{name}.py", body + "\n\n" + A_TEST)
    for path, text in extra.items():
        write(repo, path, text)
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "main")
    git(repo, "update-ref", "refs/remotes/origin/main", "HEAD")
    git(repo, "switch", "-q", "-c", "work")
    return repo


@pytest.fixture
def repo(tmp_path):
    return build(tmp_path, {})


@pytest.fixture
def shared(tmp_path):
    """The repository, with the Hub's tests that read the files outside the apps only some tests read, and a test module
    that another one imports, as tests/test_guardrails_module_tests.py imports tests/test_guardrails_size.py."""
    extra = dict.fromkeys(READERS, A_TEST)
    extra["tests/test_listing.py"] = A_TEST
    extra["tests/test_listing_more.py"] = "from test_listing import test_it as listed\n\n\n" + A_TEST
    return build(tmp_path, extra)


def commit(repo: Path, *paths: str) -> None:
    for path in paths:
        write(repo, path, f"# changed on the branch: {path}\n")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "work")


def outputs_of(repo: Path, base: str) -> tuple[dict, str]:
    """Every output the script hands to test.yml's jobs, each read as JSON but the paths, and its log."""
    done = subprocess.run([sys.executable, str(SCRIPT), "--base", base, "--shards", "3"], cwd=repo,
                          capture_output=True, text=True, check=False)
    assert done.returncode == 0, done.stderr
    outputs = dict(line.split("=", 1) for line in done.stdout.splitlines())
    return {name: value if name == "paths" else json.loads(value) for name, value in outputs.items()}, done.stderr


def select(repo: Path, base: str = "origin/main") -> tuple[dict, str]:
    """What the script hands to the python job (the paths pytest runs and the shards) and its log."""
    outputs, log = outputs_of(repo, base)
    return {name: outputs[name] for name in ("paths", "shards")}, log


def frontend(repo: Path, base: str = "origin/main") -> tuple[bool, str]:
    """Whether the script runs the frontend job and the browser smoke, and its log."""
    outputs, log = outputs_of(repo, base)
    return outputs["frontend"], log


def test_a_change_inside_an_app_no_other_depends_on_runs_that_app_alone_in_one_shard(repo):
    commit(repo, "apps/table/services.py")
    outputs, log = select(repo)
    assert outputs == {"paths": "apps/table", "shards": [1]}
    assert "::notice" in log and "table" in log


def test_a_change_to_an_app_runs_the_apps_that_require_it_and_those_whose_files_import_it(repo):
    commit(repo, "apps/sale/models.py")
    assert select(repo)[0] == {"paths": "apps/flow apps/sale apps/table", "shards": [1, 2, 3]}


def test_requires_are_followed_through_every_app_in_between(repo):
    commit(repo, "apps/tax/models.py")
    assert select(repo)[0] == {"paths": "apps/flow apps/sale apps/table apps/tax", "shards": [1, 2, 3]}


def test_a_selection_runs_in_the_whole_suite_s_shards_however_small_its_share_of_the_test_files(repo):
    # Few files can hold most of the time: the tests that walk every app are a few modules of thousands of tests.
    commit(repo, "apps/sale/models.py")
    assert select(repo)[0]["shards"] == [1, 2, 3]


def test_a_selection_of_fewer_test_files_than_shards_runs_one_shard_for_each_so_none_is_left_without_a_test(repo):
    commit(repo, "apps/table/services.py", "apps/website/services.py")
    assert select(repo)[0]["shards"] == [1, 2]


def test_changes_in_several_apps_run_each_one_with_the_apps_that_depend_on_it(repo):
    commit(repo, "apps/table/services.py", "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/table apps/website", "shards": [1, 2]}


@pytest.mark.parametrize(
    "outside",
    ["base/helpers.py", "pyproject.toml", "uv.lock", ".github/workflows/test.yml", "conftest.py", "tests/helpers.py",
     "base/tests/conftest.py", "base/tests/fake_gateway.py", "apps/__init__.py", "apps/conftest.py",
     ".dup-guard-allow", "complexipy-snapshot.json", "qa/README.md", "frontend/generated/app-icons.json",
     "packages/live", "tests/e2e/qa/probes/sale.json", "tests/e2e/qa/scenarios/bar.json", "tests/e2e/README.md",
     "docker/test_image.py"],
)
def test_a_change_outside_the_apps_runs_the_whole_suite_and_says_which_file(shared, outside):
    commit(shared, "apps/table/services.py", outside)
    outputs, log = select(shared)
    assert outputs == WHOLE_SUITE
    assert outside in log and "::warning" not in log


def test_a_removed_app_runs_the_whole_suite(repo):
    git(repo, "rm", "-q", "-r", "apps/website")
    git(repo, "commit", "-q", "-m", "work")
    assert select(repo)[0] == WHOLE_SUITE


def test_a_file_moved_from_the_platform_into_an_app_runs_the_whole_suite(repo):
    git(repo, "mv", "base/helpers.py", "apps/table/helpers.py")
    git(repo, "commit", "-q", "-m", "work")
    outputs, log = select(repo)
    assert outputs == WHOLE_SUITE
    assert "base/helpers.py" in log


def test_a_branch_that_changes_no_python_file_inside_an_app_still_runs_that_app_and_its_dependents(repo):
    commit(repo, "apps/sale/frontend/routes.ts", "apps/sale/frontend/pages/SaleList.vue",
           "apps/sale/locale/es/django.po")
    assert select(repo)[0] == {"paths": "apps/flow apps/sale apps/table", "shards": [1, 2, 3]}


def test_a_branch_that_changes_nothing_runs_the_whole_suite(repo):
    outputs, log = select(repo)
    assert outputs == WHOLE_SUITE
    assert "nothing changed" in log


def test_without_a_base_as_on_main_and_pre_it_runs_the_whole_suite(repo):
    commit(repo, "apps/table/services.py")
    outputs, log = select(repo, base="")
    assert outputs == WHOLE_SUITE
    assert "::notice" in log and "::warning" not in log


def test_when_the_base_cannot_be_found_it_runs_the_whole_suite_and_warns(repo):
    commit(repo, "apps/table/services.py")
    outputs, log = select(repo, base="origin/nowhere")
    assert outputs == WHOLE_SUITE
    assert "::warning" in log and "origin/nowhere" in log


def test_outside_a_git_repository_it_runs_the_whole_suite_and_warns(tmp_path):
    write(tmp_path, "pytest.ini", "[pytest]\ntestpaths = apps\n")
    outputs, log = select(tmp_path)
    assert outputs == WHOLE_SUITE
    assert "::warning" in log


def test_when_an_app_s_requires_cannot_be_read_it_runs_the_whole_suite_and_warns(repo):
    commit(repo, "apps/table/services.py")
    write(repo, "apps/sale/apps.py", "class SaleConfig(:\n")
    outputs, log = select(repo)
    assert outputs == WHOLE_SUITE
    assert "::warning" in log and "apps/sale/apps.py" in log


def test_a_change_to_the_size_allow_list_runs_the_size_test_alone(shared):
    commit(shared, ".file-size-allow")
    outputs, log = select(shared)
    assert outputs == {"paths": " ".join(SIZE_TESTS), "shards": [1]}
    assert "::notice" in log and "::warning" not in log


def test_a_change_to_an_e2e_spec_or_helper_runs_only_the_tests_that_read_tests_e2e(shared):
    commit(shared, "tests/e2e/sale-pos.spec.ts", "tests/e2e/helpers.ts")
    assert select(shared)[0] == {"paths": " ".join(E2E_TESTS), "shards": [1, 2, 3]}


def test_a_change_to_base_s_workbook_runs_the_tests_that_read_the_workbooks(shared):
    commit(shared, "base/WORKBOOK.md")
    assert select(shared)[0]["paths"] == " ".join(WORKBOOK_TESTS)


def test_an_app_s_workbook_in_either_language_runs_its_app_its_dependents_and_the_tests_that_read_the_workbooks(shared):
    commit(shared, "apps/sale/WORKBOOK.en.md")
    assert select(shared)[0]["paths"] == " ".join(sorted(["apps/flow", "apps/sale", "apps/table", *WORKBOOK_TESTS]))


def test_a_change_to_a_qa_journey_or_to_their_order_runs_the_tests_that_read_the_journeys(shared):
    commit(shared, "qa/journeys/restaurant.md", "qa/journey-order.txt")
    outputs, log = select(shared)
    assert outputs == {"paths": " ".join(QA_TESTS), "shards": [1, 2]}
    assert "::warning" not in log


#: Tests that name the frontend, each in its own way: outside the apps any frontend folder, a file of the frontend,
#: @erplora/ui, ESLint's files or git's list of the repository's files; inside an app, @erplora/ui or base's frontend,
#: also through a function of a tests folder.
NAMES_THE_FRONTEND = {
    "base/tests/test_catalogues.py": (
        'from pathlib import Path\n\nES = Path("base") / "frontend" / "locale" / "es.json"\n\n\n' + A_TEST
    ),
    "tests/test_shell.py": 'SHELL = "frontend/main.ts"\n\n\n' + A_TEST,
    "tests/test_components.py": 'def test_it(tmp_path):\n    assert not sorted(tmp_path.rglob("*.vue"))\n',
    "tests/test_library.py": 'from pathlib import Path\n\nUI = Path("packages") / "ui" / "src"\n\n\n' + A_TEST,
    "tests/test_lint_config.py": 'CONFIG = "eslint.config.js"\n\n\n' + A_TEST,
    "tests/test_tracked.py": (
        'import subprocess\n\n\ndef test_it():\n    subprocess.run(["git", "ls-files"], check=False)\n'
    ),
    "tests/test_searched.py": (
        'import subprocess\n\n\ndef test_it():\n    subprocess.run(["git", "grep", "-l", "TODO"], check=False)\n'
    ),
    "apps/website/tests/test_inbox_words.py": 'LOCALES = "packages/ui/src/components/Inbox/locales"\n\n\n' + A_TEST,
    "apps/sale/tests/test_icons.py": "from base.tests.shell_icons import shell_icons\n\n\n" + A_TEST,
    "apps/table/tests/test_card_words.py": "from base.tests.cards import named_on_the_card\n\n\n" + A_TEST,
    "base/tests/test_card_values.py": (
        'import json\nfrom pathlib import Path\n\nAN_ID = "id"\n'
        'WORDS = json.loads(Path("packages/ui/src/components/Assistant/locales/es.json").read_text())\n\n\n' + A_TEST
    ),
    "apps/tax/tests/test_card_ids.py": "from base.tests.test_card_values import AN_ID\n\n\n" + A_TEST,
    "apps/flow/tests/test_bell.py": "from base.tests.bell_counters import shows_its_icon\n\n\n" + A_TEST,
    "apps/sale/tests/test_bell_badge.py": "from base.tests.bell_badges import shows_its_badge\n\n\n" + A_TEST,
    "apps/table/tests/test_phones.py": 'CASES = "base/frontend/lib/phone-display.cases.json"\n\n\n' + A_TEST,
    "apps/tax/tests/test_card_kinds.py": "from base.tests.card_kinds import A_KIND\n\n\n" + A_TEST,
}
FRONTEND_READERS = sorted(NAMES_THE_FRONTEND)
#: Beside them: the helpers of a tests folder those icons and card words come from (the words through another function
#: of their module, the bell's icon through a function of another helper and its badge through two of them, the kinds
#: of a card from a helper that imports a test module whose module-level code reads the frontend, so importing anything
#: of that helper reads it too), an app's test that names the app's own frontend (it runs when its app changes), a test
#: that names neither and one that walks every app.
NOT_THE_FRONTEND = {
    "base/tests/bell_badges.py": (
        "from base.tests.bell_counters import shows_its_icon\n\n\ndef shows_its_badge():\n"
        "    return shows_its_icon()\n"
    ),
    "base/tests/card_kinds.py": (
        'from base.tests.test_card_values import AN_ID\n\nA_KIND = "kind"\n\n\ndef an_id():\n    return AN_ID\n'
    ),
    "base/tests/bell_counters.py": (
        "from base.tests.shell_icons import shell_icons\n\n\ndef shows_its_icon():\n    return shell_icons()\n"
    ),
    "base/tests/shell_icons.py": (
        'from pathlib import Path\n\n\ndef shell_icons():\n'
        '    return Path("packages/ui/src/shell/icons.ts").read_text()\n'
    ),
    "base/tests/cards.py": (
        'from pathlib import Path\n\n\ndef card_source():\n'
        '    return Path("packages/ui/src/components/Assistant/card.ts").read_text()\n\n\n'
        "def named_on_the_card():\n    return set(card_source().split())\n"
    ),
    "apps/website/tests/test_own_words.py": (
        'from pathlib import Path\n\nLOCALE = Path(__file__).parent.parent / "frontend" / "locale"\n\n\n' + A_TEST
    ),
    "tests/test_words.py": 'CATALOGUE = "base/locale/es/LC_MESSAGES/django.po"\n\n\n' + A_TEST,
    "tests/test_every_app.py": EVERY_APP["operations"],
}


@pytest.fixture
def frontend_readers(tmp_path):
    return build(tmp_path, {**NAMES_THE_FRONTEND, **NOT_THE_FRONTEND})


@pytest.mark.parametrize(
    "path",
    ["base/frontend/components/HubShell.vue", "base/frontend/locale/es.json", "frontend/main.ts", "packages/ui",
     "eslint-suppressions.json", "eslint.config.js", "frontend/generated/operation-types/sale.ts"],
)
def test_a_change_to_the_frontend_outside_the_apps_runs_only_the_tests_that_name_the_frontend(frontend_readers, path):
    commit(frontend_readers, path)
    outputs, log = select(frontend_readers)
    assert outputs == {"paths": " ".join(FRONTEND_READERS), "shards": [1, 2, 3]}
    assert "::warning" not in log


def test_a_change_to_the_frontend_beside_an_app_also_runs_the_app_and_the_tests_that_walk_every_app(frontend_readers):
    commit(frontend_readers, "apps/table/services.py", "packages/ui")
    paths = sorted({"apps/table", "tests/test_every_app.py", *FRONTEND_READERS})
    assert select(frontend_readers)[0] == {"paths": " ".join(paths), "shards": [1, 2, 3]}


def test_a_changed_test_module_outside_the_apps_runs_itself_beside_the_apps_the_branch_changes(shared):
    commit(shared, "base/tests/test_platform_1.py", "apps/table/services.py")
    assert select(shared)[0] == {"paths": "apps/table base/tests/test_platform_1.py tests/test_affected_tests.py",
                                 "shards": [1, 2, 3]}


def test_a_test_module_another_file_imports_is_a_shared_helper_and_runs_the_whole_suite(shared):
    commit(shared, "tests/test_listing.py")
    outputs, log = select(shared)
    assert outputs == WHOLE_SUITE
    assert "tests/test_listing.py" in log and "tests/test_listing_more.py" in log


def test_a_removed_test_module_no_file_imports_runs_only_the_check_of_the_selection(shared):
    git(shared, "rm", "-q", "base/tests/test_platform_2.py")
    commit(shared, "apps/table/services.py")
    assert select(shared)[0] == {"paths": "apps/table tests/test_affected_tests.py", "shards": [1, 2]}


def test_when_a_test_that_reads_a_changed_file_is_missing_it_runs_the_whole_suite_and_warns(repo):
    commit(repo, ".file-size-allow")
    outputs, log = select(repo)
    assert outputs == WHOLE_SUITE
    assert "::warning" in log and SIZE_TESTS[0] in log


@pytest.fixture
def server(tmp_path):
    """The repository with the Hub's testpaths, so a branch's Python can be anywhere the server's is."""
    return build(tmp_path, {"pytest.ini": "[pytest]\ntestpaths = base control config apps shared tests\n"})


def test_a_branch_that_changes_only_the_server_s_own_files_runs_neither_the_frontend_nor_the_browser_smoke(server):
    commit(server, *SERVER_ONLY)
    runs, log = frontend(server)
    assert runs is False
    assert f"::notice title={FRONTEND_TITLE}::" in log


@pytest.mark.parametrize("path", REACHES_THE_FRONTEND)
def test_a_branch_that_also_changes_a_file_of_the_frontend_or_one_it_reads_runs_both_and_says_which(server, path):
    commit(server, "apps/table/services.py", path)
    runs, log = frontend(server)
    assert runs is True
    assert f"::notice title={FRONTEND_TITLE}::" in log and path in log


def test_without_a_base_as_in_the_merge_queue_main_and_pre_the_frontend_and_the_browser_smoke_run(server):
    commit(server, "apps/table/services.py")
    assert frontend(server, base="")[0] is True


def test_when_the_base_cannot_be_found_the_frontend_and_the_browser_smoke_run_and_it_warns(server):
    commit(server, "apps/table/services.py")
    runs, log = frontend(server, base="origin/nowhere")
    assert runs is True
    assert "::warning" in log


def test_a_branch_that_changes_nothing_runs_the_frontend_and_the_browser_smoke(server):
    assert frontend(server)[0] is True


@functools.cache
def script():
    spec = importlib.util.spec_from_file_location("affected_tests", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_every_test_the_script_runs_for_a_file_only_some_tests_read_exists_in_the_hub():
    named = sorted({test for _, tests in script().READ_BY for test in tests})
    assert named == READERS
    assert [test for test in named if not (SCRIPT.parent.parent / test).is_file()] == []


def test_every_vitest_test_named_as_reading_a_server_file_exists_in_the_hub():
    named = sorted({test for _, tests in script().FRONTEND_READS for test in tests})
    assert named
    assert [test for test in named if not (SCRIPT.parent.parent / test).is_file()] == []


@pytest.mark.parametrize("source", EVERY_APP.values(), ids=EVERY_APP)
def test_a_change_to_any_app_runs_the_tests_outside_the_apps_whose_code_walks_every_app(tmp_path, source):
    repo = build(tmp_path, {"tests/test_every_app.py": source})
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/website tests/test_every_app.py", "shards": [1, 2]}


@pytest.mark.parametrize("source", NOT_EVERY_APP.values(), ids=NOT_EVERY_APP)
def test_a_test_outside_the_apps_that_reads_one_app_or_none_does_not_run_for_an_app_s_change(tmp_path, source):
    repo = build(tmp_path, {"tests/test_one_app.py": source})
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/website", "shards": [1]}


def test_a_module_outside_the_apps_that_walks_every_app_but_is_not_a_test_does_not_run(tmp_path):
    repo = build(tmp_path, {"base/every_app.py": EVERY_APP["operations"], "tests/conftest.py": EVERY_APP["models"]})
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/website", "shards": [1]}


@pytest.mark.parametrize("helper", ["base/tests/catalogues.py", "base/tests/test_plurals.py"], ids=["helper", "test"])
@pytest.mark.parametrize("imports", ["from base.tests.{name} import catalogues", "from .{name} import catalogues"],
                         ids=["absolute", "relative"])
def test_a_test_that_walks_every_app_through_a_function_of_a_tests_folder_runs_for_an_app_s_change(
    tmp_path, helper, imports
):
    test = imports.format(name=Path(helper).stem) + "\n\n\n" + A_TEST
    repo = build(tmp_path, {helper: CATALOGUES, "base/tests/test_quotes.py": test})
    commit(repo, "apps/website/services.py")
    chosen = {"apps/website", "base/tests/test_quotes.py", *([helper] if "test_" in helper else [])}
    assert select(repo)[0] == {"paths": " ".join(sorted(chosen)), "shards": list(range(1, len(chosen) + 1))}


@pytest.mark.parametrize("name, chosen", [("production_sources", True), ("base_sources", False)])
def test_a_test_that_imports_from_the_helper_beside_it_a_function_walking_every_app_with_a_constant_runs(
    tmp_path, name, chosen
):
    """Imported without its folder, which pytest puts on the path, as the tests of the tests folder import their
    helpers; the apps' folder is named in a constant of the helper's module that only the walking function uses."""
    test = f"from sources import {name}\n\n\n" + A_TEST
    repo = build(tmp_path, {"tests/sources.py": SOURCES, "tests/test_messages.py": test})
    commit(repo, "apps/website/services.py")
    paths = "apps/website tests/test_messages.py" if chosen else "apps/website"
    assert select(repo)[0] == {"paths": paths, "shards": [1, 2] if chosen else [1]}


COUNT = "\n\ndef catalogue_count():\n    return len(catalogues())\n"


@pytest.mark.parametrize(
    "helpers",
    [{"base/tests/catalogues.py": CATALOGUES + COUNT},
     {"base/tests/catalogues.py": CATALOGUES, "base/tests/counts.py": "from .catalogues import catalogues\n" + COUNT}],
    ids=["same-module", "another-helper"],
)
def test_a_test_that_imports_a_function_of_a_tests_folder_calling_another_that_walks_every_app_runs_for_an_app_s_change(
    tmp_path, helpers
):
    module = "counts" if "base/tests/counts.py" in helpers else "catalogues"
    test = f"from base.tests.{module} import catalogue_count\n\n\n" + A_TEST
    repo = build(tmp_path, {**helpers, "base/tests/test_count.py": test})
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/website base/tests/test_count.py", "shards": [1, 2]}


@pytest.mark.parametrize(
    "module, name",
    [("base/tests/catalogues.py", "one_catalogue"), ("base/catalogues.py", "catalogues")],
    ids=["a-helper-s-function-that-reads-one-file", "the-platform-s-code"],
)
def test_a_test_that_imports_what_does_not_walk_every_app_does_not_run_for_an_app_s_change(tmp_path, module, name):
    """A helper's function that reads one file, beside one that walks every app, as most tests import a fixture of
    base/tenancy/tests/hubs.py; and the platform's code, which walks every app for its own reasons and which nearly
    every test imports."""
    test = f"from {module.removesuffix('.py').replace('/', '.')} import {name}\n\n\n" + A_TEST
    repo = build(tmp_path, {module: CATALOGUES, "base/tests/test_quotes.py": test})
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/website", "shards": [1]}


def test_the_tests_that_walk_every_app_do_not_run_when_the_branch_changes_no_app(tmp_path):
    repo = build(tmp_path, {**dict.fromkeys(READERS, A_TEST), "tests/test_every_app.py": EVERY_APP["operations"]})
    commit(repo, "tests/e2e/sale-pos.spec.ts")
    assert select(repo)[0] == {"paths": " ".join(E2E_TESTS), "shards": [1, 2, 3]}


def test_when_a_test_outside_the_apps_cannot_be_read_it_runs_the_whole_suite_and_warns(tmp_path):
    repo = build(tmp_path, {"tests/test_broken.py": "def test_it(:\n"})
    commit(repo, "apps/website/services.py")
    outputs, log = select(repo)
    assert outputs == WHOLE_SUITE
    assert "::warning" in log and "tests/test_broken.py" in log


#: An app's own code that walks every app, as Automations' catalog of the actions of every app: a function that walks
#: them, one that calls it and one that reads a single operation.
CATALOG = (
    "from live.operations import get, registry\n\n\n"
    "def every_operation():\n    return sorted(registry)\n\n\n"
    "def ask_first_catalog():\n    return every_operation()\n\n\n"
    'def one_operation():\n    return get("sale.sale.create")\n'
)
#: An app's package that imports its modules and walks every app with a function of its own.
QUERIES = (
    "from live.operations import registry\n\nfrom . import catalog\n\n\ndef every_name():\n    return list(registry)\n"
)
#: An app's module with a constant that walks every app, a function that reads it and one that does not.
PHRASING = (
    "from live.operations import registry\n\nLABELS = {name: name.title() for name in registry}\n\n\n"
    "def label(name):\n    return LABELS[name]\n\n\ndef plain(name):\n    return name\n"
)
#: A helper of an app's tests folder that grants a person what every app declares, as most apps' conftest.py do.
PEOPLE = "from live.meta import all_live_app_configs\n\n\ndef ctx_for(role):\n    return all_live_app_configs(), role\n"


def a_test(imports: str, check: str) -> str:
    return f"{imports}\n\n\ndef test_it():\n    assert {check}\n"


USES_THE_APP_S_WALKER = {
    "its-package": a_test("from apps.flow import queries", "queries.catalog.ask_first_catalog()"),
    "its-module": a_test("from apps.flow.queries import catalog", "catalog.every_operation()"),
    "its-function": a_test("from apps.flow.queries.catalog import ask_first_catalog", "ask_first_catalog()"),
    "a-whole-import": a_test("import apps.flow.queries.catalog", "apps.flow.queries.catalog.ask_first_catalog()"),
    "a-function-of-its-package": a_test("from apps.flow.queries import every_name", "every_name()"),
    "a-function-reading-a-walking-constant": a_test("from apps.flow.phrasing import label", 'label("sale.x.y")'),
}
USES_NO_WALKER = {
    "its-own-operations": a_test("from live.operations import registry\n\nfrom apps.flow.models import Flow",
                                 '[name for name in registry if name.startswith("flow.")] and Flow'),
    "one-operation": a_test("from apps.flow.queries.catalog import one_operation", "one_operation()"),
    "a-function-beside-a-walking-constant": a_test("from apps.flow.phrasing import plain", 'plain("x")'),
    "a-helper-granting-every-app-s-permissions": a_test("from apps.flow.tests.people import ctx_for", 'ctx_for("a")'),
}


def walking_app(tmp_path: Path, test: str, extra: dict[str, str] | None = None) -> Path:
    """The repository, with the Automations app's code that walks every app, a service that calls it and
    test_words.py, one of its tests."""
    return build(tmp_path, {
        **(extra or {}), "apps/flow/queries/__init__.py": QUERIES,
        "apps/flow/queries/catalog.py": CATALOG, "apps/flow/phrasing.py": PHRASING, "apps/flow/tests/people.py": PEOPLE,
        "apps/flow/services.py": "from apps.flow.queries.catalog import ask_first_catalog\n\n\ndef offer():\n"
                                 "    return ask_first_catalog()\n",
        "apps/flow/tests/test_words.py": test,
    })


@pytest.mark.parametrize("test", USES_THE_APP_S_WALKER.values(), ids=USES_THE_APP_S_WALKER)
def test_a_change_to_any_app_runs_the_tests_inside_an_app_that_use_its_code_walking_every_app(tmp_path, test):
    repo = walking_app(tmp_path, test)
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/flow/tests/test_words.py apps/website", "shards": [1, 2]}


@pytest.mark.parametrize("test", USES_NO_WALKER.values(), ids=USES_NO_WALKER)
def test_a_test_inside_an_app_that_reads_every_app_only_for_its_own_does_not_run_for_another_app_s_change(
    tmp_path, test
):
    repo = walking_app(tmp_path, test)
    commit(repo, "apps/website/services.py")
    assert select(repo)[0] == {"paths": "apps/website", "shards": [1]}


def test_the_tests_inside_an_app_that_walk_every_app_do_not_run_when_the_branch_changes_no_app(tmp_path):
    repo = walking_app(tmp_path, USES_THE_APP_S_WALKER["its-function"], dict.fromkeys(READERS, A_TEST))
    commit(repo, "tests/e2e/sale-pos.spec.ts")
    assert select(repo)[0] == {"paths": " ".join(E2E_TESTS), "shards": [1, 2, 3]}


def attribute(owner: object, name: str) -> object:
    """An attribute, read without running a property: a lazy object's (settings), from the object it wraps, which
    holds it whether or not a test has overridden a setting before."""
    if isinstance(owner, LazyObject):
        owner = owner._wrapped
    return inspect.getattr_static(owner, name, None)


def running(name: str) -> object:
    """What a dotted name is in the running Hub: its longest importable module, then its attributes; None when no
    part of it can be imported."""
    parts = name.split(".")
    for cut in range(len(parts), 0, -1):
        try:
            module = importlib.import_module(".".join(parts[:cut]))
        except ModuleNotFoundError:
            continue
        return functools.reduce(attribute, parts[cut:], module)
    return None


def imported(tree: ast.AST) -> dict[str, object]:
    """What each name that a module's imports bind is in the running Hub."""
    names = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                importlib.import_module(alias.name)
                bound = alias.name if alias.asname else alias.name.partition(".")[0]
                names[alias.asname or bound] = importlib.import_module(bound)
        elif isinstance(node, ast.ImportFrom) and node.module and not node.level:
            names.update((alias.asname or alias.name, running(f"{node.module}.{alias.name}"))
                         for alias in node.names if alias.name != "*")
    return names


def value(node: ast.AST, names: dict[str, object]) -> object:
    """What a name or an attribute of a module's code is in the running Hub, when it starts at an import."""
    if isinstance(node, ast.Name):
        return names.get(node.id)
    if isinstance(node, ast.Attribute) and (owner := value(node.value, names)) is not None:
        return attribute(owner, node.attr)
    return None


def reaches(path: Path, collections: list[object]) -> bool:
    """Whether a test module's code reaches one of the collections of every app, through any import of the Hub."""
    tree = ast.parse(path.read_text(encoding="utf-8"))
    names = imported(tree)
    reached = {id(collection) for collection in collections if collection is not None}
    return any(id(value(node, names)) in reached for node in ast.walk(tree))


def outside_the_apps() -> Iterator[str]:
    """Every test module of pytest's testpaths outside the apps, by its path."""
    module = script()
    for folder in sorted(set(module.testpaths(ROOT)) - {module.APPS}):
        for path in sorted((ROOT / folder).rglob("*.py")):
            if module.TEST_MODULE.fullmatch(path.name):
                yield str(path.relative_to(ROOT))


def test_every_collection_of_every_app_the_script_looks_for_is_one_of_the_running_hub_s():
    assert [name for name in script().EVERY_APP if running(name) is None] == []


def test_a_setting_overridden_by_an_earlier_test_still_lets_the_check_read_the_installed_apps():
    with override_settings(DEBUG=True):
        pass
    found = running("django.conf.settings.INSTALLED_APPS")
    assert found is not None and found is django_settings.INSTALLED_APPS


def test_every_test_outside_the_apps_that_reaches_a_collection_of_every_app_runs_when_an_app_changes():
    module = script()
    collections = [running(name) for name in module.EVERY_APP]
    reaching = {path for path in outside_the_apps() if reaches(ROOT / path, collections)}
    assert set(SEEN_IN_THE_MERGE_QUEUE) <= reaching
    assert sorted(reaching - module.every_app_tests(ROOT, module.testpaths(ROOT))) == []


def test_every_test_seen_walking_every_app_through_a_helper_runs_when_an_app_changes():
    module = script()
    assert sorted(set(SEEN_THROUGH_A_HELPER) - module.every_app_tests(ROOT, module.testpaths(ROOT))) == []


def test_every_test_seen_reading_the_frontend_runs_when_the_frontend_outside_the_apps_changes():
    module = script()
    assert sorted(set(SEEN_READING_THE_FRONTEND) - module.frontend_tests(ROOT, module.testpaths(ROOT))) == []


def test_every_test_seen_walking_every_app_through_its_app_s_code_runs_when_an_app_changes():
    module = script()
    assert sorted(set(WALKING_INSIDE_THE_APPS) - module.every_app_tests(ROOT, module.testpaths(ROOT))) == []


@functools.cache
def collections_of_every_app() -> frozenset[int]:
    return frozenset(id(found) for found in map(running, script().EVERY_APP) if found is not None)


def own_code(found: object) -> bool:
    """Whether found is a function or a class of an app's own code, not of its tests."""
    if not (inspect.isfunction(found) or inspect.isclass(found)):
        return False
    module = found.__module__ or ""
    return module.startswith("apps.") and ".tests" not in module


@functools.cache
def code_of(found: object) -> tuple[ast.AST, ...]:
    """A function's or a class's code; none for a class built at run time, which has no source."""
    try:
        source = inspect.getsource(found)
    except OSError:
        return ()
    return tuple(ast.walk(ast.parse(textwrap.dedent(source))))


def walks(found: object, seen: set[int]) -> bool:
    """Whether a function or a class of an app's own code reaches one of the collections of every app, by its code or
    through the functions and classes of its module that it names."""
    seen.add(id(found))
    names = vars(sys.modules[found.__module__])
    for node in code_of(found):
        named = value(node, names)
        if id(named) in collections_of_every_app():
            return True
        if own_code(named) and named.__module__ == found.__module__ and id(named) not in seen and walks(named, seen):
            return True
    return False


@functools.cache
def walker(found: object) -> bool:
    return walks(found, set())


def uses_a_walker(path: Path) -> bool:
    """Whether a test module's code uses a function or a class of an app's own code that walks every app, through any
    import of the Hub."""
    tree = ast.parse(path.read_text(encoding="utf-8"))
    names = imported(tree)
    return any(own_code(named := value(node, names)) and walker(named) for node in ast.walk(tree))


def inside_the_apps() -> Iterator[str]:
    """Every test module of the apps' tests folders, by its path."""
    module = script()
    for path in sorted((ROOT / module.APPS).rglob("*.py")):
        if "tests" in path.relative_to(ROOT).parts[:-1] and module.TEST_MODULE.fullmatch(path.name):
            yield str(path.relative_to(ROOT))


def test_every_test_inside_the_apps_that_uses_an_app_s_code_walking_every_app_runs_when_an_app_changes():
    module = script()
    using = {path for path in inside_the_apps() if uses_a_walker(ROOT / path)}
    assert set(SEEN_INSIDE_THE_APPS_IN_THE_MERGE_QUEUE) <= using
    assert sorted(using - module.every_app_tests(ROOT, module.testpaths(ROOT))) == []
