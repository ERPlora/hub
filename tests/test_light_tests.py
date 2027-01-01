"""What a light run of the CI chooses (scripts/light_tests.py): a few shards that fit the small runners, never the whole
suite, and the browser smoke of the apps whose screens the branch changes; the merge queue runs it all before anything
reaches main."""

import json
import subprocess
import sys
from pathlib import Path

import pytest
from scratch_git import commit_files, run_git

from scripts import light_tests
from scripts.checks import swept

ROOT = Path(__file__).resolve().parents[1]
GUARDRAIL = "tests/test_guardrails_size.py"
ROUTE_MAP = "base/tests/test_export_operation_routes.py"
MIGRATIONS = "base/tests/test_migration_safety.py"
CARD_READS = "base/tests/test_card_reads.py"
SCREEN_NAMES = "base/tests/test_assistant_screen_names.py"
SCREEN_QUOTES = "base/tests/test_assistant_screen_quotes.py"
OPEN_BY_DEFAULT = "base/tests/test_assistant_open_by_default.py"
#: The tests that hold a closed list of what every operation answers, says of itself to the assistant or opens to a
#: screen, to an API key and to the assistant, and the one that the map of every route is the API's.
OF_THE_OPERATIONS = {CARD_READS, SCREEN_NAMES, SCREEN_QUOTES, OPEN_BY_DEFAULT, "base/tests/test_api_actions.py",
                     "base/tests/test_shapes.py", "base/tests/test_assistant_reads_whole.py", ROUTE_MAP}
QUOTES = "base/tests/test_locale_quotes.py"
CATALOGS = {QUOTES, "base/tests/test_locale_plurals.py", "base/tests/test_po.py"}
#: The server's files of a change to Sales that added a notice whose English text quoted with «…».
A_NEW_NOTICE = [
    "apps/sale/WORKBOOK.en.md", "apps/sale/WORKBOOK.md", "apps/sale/frontend/locale/en.json",
    "apps/sale/frontend/pages/PosPage.vue", "apps/sale/locale/es/LC_MESSAGES/django.mo",
    "apps/sale/locale/es/LC_MESSAGES/django.po", "apps/sale/schemas/settings.py", "apps/sale/services/settings.py",
    "apps/sale/services/settings_attempts.py", "apps/sale/tests/test_services_settings_attempts.py",
    "base/tests/test_attempts_migrations.py", "tests/e2e/sale-lost-answer.spec.ts",
]


def a_smoke_spec(count: int) -> str:
    return "".join(f"test('SALE-F{number:02}: a walk @smoke', async () => {{}})\n" for number in range(count))


def a_module_of(count: int) -> str:
    return "".join(f"def test_{number}():\n    pass\n\n\n" for number in range(count))


def app(name: str, requires: list[str], count: int) -> dict[str, str]:
    return {f"apps/{name}/apps.py": f"class Config:\n    requires = {requires!r}\n",
            f"apps/{name}/services.py": "", f"apps/{name}/tests/test_{name}.py": a_module_of(count)}


@pytest.fixture
def repo(tmp_path):
    run_git(tmp_path, "init", "-q", "-b", "work")
    commit_files(tmp_path, {
        "pytest.ini": "[pytest]\ntestpaths = base apps tests\n",
        **app("tax", [], 10), **app("sale", ["tax"], 3000), **app("invoice", ["tax"], 3000),
        **app("table", ["sale"], 100), **app("website", [], 5),
        "base/services/hub.py": "", "base/tests/test_services_hub.py": a_module_of(1),
        "base/tests/test_every_app.py": "from django.apps import apps\n\nALL = apps.get_app_configs()\n" + a_module_of(1),
        "base/tests/test_pages.py": "PAGE = 'frontend/App.vue'\n" + a_module_of(1), "frontend/App.vue": "",
        GUARDRAIL: a_module_of(1), "tests/test_affected_tests.py": a_module_of(1), "uv.lock": "",
        "frontend/generated/operations.json": "{}", MIGRATIONS: a_module_of(1),
        "apps/sale/migrations/0001_initial.py": "", "base/migrations/0001_initial.py": "",
        "apps/sale/frontend/pages/SalePage.vue": "", "apps/table/frontend/pages/FloorPage.vue": "",
        "apps/sales_order/apps.py": "class Config:\n    requires = []\n",
        "apps/sales_order/frontend/pages/OrdersPage.vue": "",
        "tests/e2e/sale-pos.spec.ts": a_smoke_spec(2), "tests/e2e/sale-notes.spec.ts": "test('SALE-F09: notes', () => {})\n",
        "tests/e2e/sales-order-list.spec.ts": a_smoke_spec(1), "tests/e2e/table-floor.spec.ts": a_smoke_spec(8),
    })
    run_git(tmp_path, "update-ref", "refs/remotes/origin/develop", "HEAD")
    return tmp_path


def run(repo: Path, base: str = "origin/develop") -> subprocess.CompletedProcess[str]:
    return subprocess.run([sys.executable, "-m", "scripts.light_tests", "--base", base, "--shards", "6"], cwd=repo, text=True,
                          capture_output=True, check=False, env={"PATH": "/usr/bin:/bin", "PYTHONPATH": str(ROOT)})


def select(repo: Path, *changed: str) -> tuple[dict, str]:
    if changed:
        commit_files(repo, dict.fromkeys(changed, "# changed\n"))
    done = run(repo)
    assert done.returncode == 0, done.stderr
    outputs = dict(line.split("=", 1) for line in done.stdout.splitlines())
    return {"paths": outputs["paths"].split(), "shards": json.loads(outputs["shards"]),
            "frontend": json.loads(outputs["frontend"]), "smoke": outputs["smoke"].split()}, done.stderr


def test_a_branch_that_changes_nothing_as_a_promotion_runs_no_test_and_no_frontend(repo):
    assert select(repo)[0] == {"paths": [], "shards": [], "frontend": False, "smoke": []}


def test_a_change_to_an_app_runs_it_with_the_apps_that_depend_on_it_and_the_guardrails(repo):
    chosen, _ = select(repo, "apps/sale/services.py")
    assert chosen == {"paths": ["apps/sale", "apps/table", GUARDRAIL], "shards": [1, 2], "frontend": False, "smoke": []}


def test_an_app_most_others_depend_on_runs_alone_and_the_log_says_who_runs_the_rest(repo):
    chosen, log = select(repo, "apps/tax/services.py")
    assert chosen["paths"] == ["apps/tax", GUARDRAIL]
    assert chosen["shards"] == [1]
    assert "apps/invoice" in log and "merge queue" in log


def test_a_new_notice_of_an_app_runs_the_tests_that_read_the_texts_of_every_app():
    paths = light_tests.chosen(ROOT, A_NEW_NOTICE)
    assert CATALOGS | {"apps/flow/tests/test_field_words.py", "apps/flow/tests/test_action_words.py"} <= paths
    assert light_tests.tests_in(ROOT, paths) <= light_tests.BUDGET


def test_a_light_run_runs_what_the_checks_before_a_push_choose_beyond_the_changed_app():
    assert swept(A_NEW_NOTICE) <= light_tests.chosen(ROOT, A_NEW_NOTICE)


WALKER = "from django.apps import apps\n\nALL = apps.get_app_configs()\n" + a_module_of(1)


@pytest.fixture
def walked(repo):
    commit_files(repo, {"tests/test_walker.py": WALKER})
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    return repo


@pytest.mark.parametrize("changed", ["apps/tax/services.py", "base/services/hub.py"])
def test_a_change_to_the_server_runs_the_tests_of_the_tests_folder_that_walk_every_app(walked, changed):
    assert "tests/test_walker.py" in select(walked, changed)[0]["paths"]


def test_the_tests_that_walk_every_app_take_no_room_from_the_apps_that_depend_on_the_changed_one(repo):
    commit_files(repo, {"tests/test_walker.py": WALKER + a_module_of(3000)})
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    assert {"apps/sale", "apps/table", "tests/test_walker.py"} <= set(select(repo, "apps/sale/services.py")[0]["paths"])


@pytest.mark.parametrize("changed", ["uv.lock", ".github/workflows/ci.yml", "frontend/App.vue"])
def test_a_change_outside_what_they_walk_leaves_those_tests_to_the_merge_queue(walked, changed):
    assert "tests/test_walker.py" not in select(walked, changed)[0]["paths"]


@pytest.mark.parametrize("catalog", ["apps/sale", "base", "control"])
def test_a_branch_that_changes_a_catalog_runs_every_test_of_the_catalogs(repo, catalog):
    commit_files(repo, dict.fromkeys((*CATALOGS, "base/tests/test_locale_new.py"), a_module_of(1)))
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    paths = set(select(repo, f"{catalog}/locale/es/LC_MESSAGES/django.po")[0]["paths"])
    assert CATALOGS | {"base/tests/test_locale_new.py"} <= paths


def test_the_slow_tests_that_walk_every_app_are_left_to_the_merge_queue(repo):
    assert "base/tests/test_every_app.py" not in select(repo, "apps/website/services.py")[0]["paths"]


def test_a_change_to_the_platform_runs_the_tests_named_after_it(repo):
    assert select(repo, "base/services/hub.py")[0]["paths"] == ["base/tests/test_services_hub.py", GUARDRAIL]


def test_a_change_outside_the_hub_suite_never_brings_the_tests_of_another_suite(repo):
    commit_files(repo, {"reports_runner/runner/block.py": "", "reports_runner/tests/test_block.py": a_module_of(1)})
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    chosen, log = select(repo, "reports_runner/runner/block.py")
    assert chosen["paths"] == [GUARDRAIL]
    assert "reports_runner/runner/block.py" in log and "merge queue" in log


def test_a_change_no_test_is_named_after_never_runs_the_whole_suite(repo):
    chosen, log = select(repo, "uv.lock")
    assert (chosen["paths"], chosen["shards"]) == ([GUARDRAIL], [1])
    assert "uv.lock" in log and "merge queue" in log


def test_a_change_to_the_frontend_runs_the_frontend_and_the_tests_that_name_it(repo):
    chosen, _ = select(repo, "frontend/App.vue")
    assert chosen["frontend"] is True
    assert "base/tests/test_pages.py" in chosen["paths"]


def test_a_changed_test_module_runs_itself_also_when_another_imports_it(repo):
    commit_files(repo, {"base/tests/test_more.py": "from test_pages import PAGE\n"})
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    assert "base/tests/test_pages.py" in select(repo, "base/tests/test_pages.py")[0]["paths"]


def test_a_removed_test_module_is_not_named(repo):
    (repo / "base/tests/test_pages.py").unlink()
    run_git(repo, "commit", "-aqm", "remove")
    assert "base/tests/test_pages.py" not in select(repo)[0]["paths"]


def test_the_shards_never_pass_three(repo):
    commit_files(repo, {f"apps/sale/tests/test_more_{number}.py": a_module_of(3000) for number in range(4)})
    assert select(repo)[0]["shards"] == [1, 2, 3]


def test_a_file_the_selection_cannot_read_runs_the_whole_suite_instead_of_failing_or_choosing_less(repo):
    commit_files(repo, {"base/tests/fake_imap.py": "def newer than this Python:\n"})
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    chosen, log = select(repo, "frontend/App.vue")
    assert chosen == {"paths": [], "shards": [1, 2, 3, 4, 5, 6], "frontend": True, "smoke": []}
    assert "::warning" in log and "base/tests/fake_imap.py" in log and "whole suite" in log


def test_a_base_that_is_not_there_turns_the_run_red_instead_of_choosing_nothing(repo):
    done = run(repo, "origin/gone")
    assert done.returncode != 0
    assert "origin/gone" in done.stderr


def test_a_branch_that_changes_the_map_of_every_route_runs_the_test_that_it_is_the_api_s(repo):
    chosen, log = select(with_the_tests_of_the_operations(repo), "frontend/generated/operations.json")
    assert chosen["paths"] == [ROUTE_MAP, GUARDRAIL]
    assert "no test is named after" not in log


@pytest.mark.parametrize("migration", ["apps/sale/migrations/0002_price.py", "base/migrations/0001_initial.py"])
def test_a_branch_with_a_migration_runs_the_test_that_the_code_of_before_survives_it(repo, migration):
    assert MIGRATIONS in select(repo, migration)[0]["paths"]


def with_the_tests_of_the_operations(repo: Path) -> Path:
    commit_files(repo, dict.fromkeys(OF_THE_OPERATIONS, a_module_of(1)))
    run_git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    return repo


@pytest.mark.parametrize("door", ["apps/sale/services.py", "apps/sale/services/orders.py", "apps/sale/queries.py",
                                  "apps/sale/schemas/orders.py", "base/services/hub.py", "apps/sale/api.py",
                                  "apps/sale/live.py", "base/api/home.py", "base/api_help.py", "base/live.py"])
def test_a_branch_that_changes_the_operations_of_an_app_or_their_routes_runs_the_tests_of_every_operation(repo, door):
    assert set(select(with_the_tests_of_the_operations(repo), door)[0]["paths"]) >= OF_THE_OPERATIONS


def test_a_branch_that_gives_a_read_of_an_app_a_route_runs_the_test_that_the_assistant_does_what_a_screen_does(repo):
    """A route makes the read one a screen uses, which the assistant then does too or says why not."""
    chosen = select(with_the_tests_of_the_operations(repo), "apps/table/api.py", "frontend/generated/operations.json")[0]
    assert OPEN_BY_DEFAULT in chosen["paths"]


@pytest.mark.parametrize("changed", ["apps/sale/frontend/pages/SalePage.vue", "apps/sale/models.py",
                                     "apps/sale/tests/test_sale.py", "base/tenancy/services.py",
                                     "apps/sale/tests/test_api.py", "base/tests/test_live.py"])
def test_a_change_that_declares_no_operation_leaves_the_tests_of_the_operations_to_the_merge_queue(repo, changed):
    assert not set(select(with_the_tests_of_the_operations(repo), changed)[0]["paths"]) & OF_THE_OPERATIONS


def test_a_change_to_an_app_s_screen_runs_the_smoke_tests_named_after_that_app_in_one_job(repo):
    chosen, log = select(repo, "apps/sale/frontend/pages/SalePage.vue")
    assert chosen["smoke"] == ["tests/e2e/sale-pos.spec.ts"]
    assert "tests/e2e/sale-pos.spec.ts" in log


@pytest.mark.parametrize("changed", ["apps/sale/services.py", "apps/sale/frontend/pages/SalePage.test.ts",
                                     "apps/sale/frontend/__tests__/mount.ts"])
def test_a_change_no_screen_draws_runs_no_smoke(repo, changed):
    assert select(repo, changed)[0]["smoke"] == []


def test_a_change_to_what_every_screen_shares_leaves_the_smoke_to_the_merge_queue(repo):
    chosen, log = select(repo, "frontend/App.vue")
    assert chosen["smoke"] == []
    assert "frontend/App.vue" in log and "merge queue" in log


def test_a_test_of_the_shared_frontend_changes_no_screen(repo):
    assert "may change every screen" not in select(repo, "frontend/App.test.ts")[1]


def test_the_smoke_of_a_light_run_takes_the_apps_that_fit_one_job_and_says_which_it_leaves(repo):
    chosen, log = select(repo, "apps/sale/frontend/pages/SalePage.vue", "apps/table/frontend/pages/FloorPage.vue")
    assert chosen["smoke"] == ["tests/e2e/sale-pos.spec.ts"]
    assert "tests/e2e/table-floor.spec.ts" in log and "merge queue" in log
