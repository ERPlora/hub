"""What a light run of the CI chooses (scripts/light_tests.py): a few shards that fit the small runners, never the whole
suite; the merge queue runs it all before anything reaches main."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
GUARDRAIL = "tests/test_guardrails_size.py"


def git(repo: Path, *args: str) -> None:
    command = ["git", "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", "-c", "user.name=t"]
    subprocess.run([*command, "-c", "user.email=t@example.com", *args], cwd=repo, check=True, capture_output=True)


def a_module_of(count: int) -> str:
    return "".join(f"def test_{number}():\n    pass\n\n\n" for number in range(count))


def commit(repo: Path, files: dict[str, str]) -> None:
    for name, text in files.items():
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        (repo / name).write_text(text, encoding="utf-8")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "change")


def app(name: str, requires: list[str], count: int) -> dict[str, str]:
    return {f"apps/{name}/apps.py": f"class Config:\n    requires = {requires!r}\n",
            f"apps/{name}/services.py": "", f"apps/{name}/tests/test_{name}.py": a_module_of(count)}


@pytest.fixture
def repo(tmp_path):
    git(tmp_path, "init", "-q", "-b", "work")
    commit(tmp_path, {
        "pytest.ini": "[pytest]\ntestpaths = base apps tests\n",
        **app("tax", [], 10), **app("sale", ["tax"], 3000), **app("invoice", ["tax"], 3000),
        **app("table", ["sale"], 100), **app("website", [], 5),
        "base/services/hub.py": "", "base/tests/test_services_hub.py": a_module_of(1),
        "base/tests/test_every_app.py": "from django.apps import apps\n\nALL = apps.get_app_configs()\n" + a_module_of(1),
        "base/tests/test_pages.py": "PAGE = 'frontend/App.vue'\n" + a_module_of(1), "frontend/App.vue": "",
        GUARDRAIL: a_module_of(1), "tests/test_affected_tests.py": a_module_of(1), "uv.lock": "",
    })
    git(tmp_path, "update-ref", "refs/remotes/origin/develop", "HEAD")
    return tmp_path


def run(repo: Path, base: str = "origin/develop") -> subprocess.CompletedProcess[str]:
    return subprocess.run([sys.executable, "-m", "scripts.light_tests", "--base", base], cwd=repo, text=True,
                          capture_output=True, check=False, env={"PATH": "/usr/bin:/bin", "PYTHONPATH": str(ROOT)})


def select(repo: Path, *changed: str) -> tuple[dict, str]:
    if changed:
        commit(repo, dict.fromkeys(changed, "# changed\n"))
    done = run(repo)
    assert done.returncode == 0, done.stderr
    outputs = dict(line.split("=", 1) for line in done.stdout.splitlines())
    return {"paths": outputs["paths"].split(), "shards": json.loads(outputs["shards"]),
            "frontend": json.loads(outputs["frontend"])}, done.stderr


def test_a_branch_that_changes_nothing_as_a_promotion_runs_no_test_and_no_frontend(repo):
    assert select(repo)[0] == {"paths": [], "shards": [], "frontend": False}


def test_a_change_to_an_app_runs_it_with_the_apps_that_depend_on_it_and_the_guardrails(repo):
    chosen, _ = select(repo, "apps/sale/services.py")
    assert chosen == {"paths": ["apps/sale", "apps/table", GUARDRAIL], "shards": [1, 2], "frontend": False}


def test_an_app_most_others_depend_on_runs_alone_and_the_log_says_who_runs_the_rest(repo):
    chosen, log = select(repo, "apps/tax/services.py")
    assert chosen["paths"] == ["apps/tax", GUARDRAIL]
    assert chosen["shards"] == [1]
    assert "apps/invoice" in log and "merge queue" in log


def test_the_tests_that_walk_every_app_are_left_to_the_merge_queue(repo):
    assert "base/tests/test_every_app.py" not in select(repo, "apps/website/services.py")[0]["paths"]


def test_a_change_to_the_platform_runs_the_tests_named_after_it(repo):
    assert select(repo, "base/services/hub.py")[0]["paths"] == ["base/tests/test_services_hub.py", GUARDRAIL]


def test_a_change_no_test_is_named_after_never_runs_the_whole_suite(repo):
    chosen, log = select(repo, "uv.lock")
    assert (chosen["paths"], chosen["shards"]) == ([GUARDRAIL], [1])
    assert "uv.lock" in log and "merge queue" in log


def test_a_change_to_the_frontend_runs_the_frontend_and_the_tests_that_name_it(repo):
    chosen, _ = select(repo, "frontend/App.vue")
    assert chosen["frontend"] is True
    assert "base/tests/test_pages.py" in chosen["paths"]


def test_a_changed_test_module_runs_itself_also_when_another_imports_it(repo):
    commit(repo, {"base/tests/test_more.py": "from test_pages import PAGE\n"})
    git(repo, "update-ref", "refs/remotes/origin/develop", "HEAD")
    assert "base/tests/test_pages.py" in select(repo, "base/tests/test_pages.py")[0]["paths"]


def test_a_removed_test_module_is_not_named(repo):
    (repo / "base/tests/test_pages.py").unlink()
    git(repo, "commit", "-aqm", "remove")
    assert "base/tests/test_pages.py" not in select(repo)[0]["paths"]


def test_the_shards_never_pass_three(repo):
    commit(repo, {f"apps/sale/tests/test_more_{number}.py": a_module_of(3000) for number in range(4)})
    assert select(repo)[0]["shards"] == [1, 2, 3]


def test_a_base_that_is_not_there_turns_the_run_red_instead_of_choosing_nothing(repo):
    done = run(repo, "origin/gone")
    assert done.returncode != 0
    assert "origin/gone" in done.stderr
