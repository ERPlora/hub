"""promote.yml: who starts it, what its tokens may do and where it runs, and that a red queue or a deploy of pre wakes it."""

from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
WORKFLOWS = ROOT / ".github" / "workflows"
WORKFLOW = yaml.safe_load((WORKFLOWS / "promote.yml").read_text())
# PyYAML reads the key `on` as true (YAML 1.1).
EVENTS = WORKFLOW[True]
(JOB,) = WORKFLOW["jobs"].values()
APP_TOKEN = next(step for step in JOB["steps"] if "create-github-app-token" in step.get("uses", ""))
STEP = next(step for step in JOB["steps"] if "scripts.promote" in step.get("run", ""))


def test_it_does_nothing_until_the_repository_variable_turns_it_on():
    assert JOB["if"] == "${{ vars.PROMOTE == 'on' }}"


def test_only_a_clock_the_ends_of_ci_and_deploy_and_a_person_start_it():
    assert set(EVENTS) == {"schedule", "workflow_run", "workflow_dispatch"}
    # Of any branch: GitHub skips most of the clock's turns, and the runs of the working branches make up for them.
    assert EVENTS["workflow_run"] == {"workflows": ["ci", "deploy"], "types": ["completed"]}
    names = {yaml.safe_load((WORKFLOWS / f"{name}.yml").read_text())["name"] for name in ("ci", "deploy")}
    assert names == set(EVENTS["workflow_run"]["workflows"])


def test_nobody_outside_the_repository_can_wake_it():
    for name in ("ci", "deploy"):
        events = set(yaml.safe_load((WORKFLOWS / f"{name}.yml").read_text())[True])
        assert events <= {"push", "merge_group", "workflow_dispatch"}


def test_the_step_knows_which_branch_has_just_gone_red():
    assert STEP["env"]["RED_BRANCH"] == ("${{ github.event.workflow_run.conclusion != 'success'"
                                         " && github.event.workflow_run.head_branch || '' }}")


def test_a_person_may_ask_for_one_of_the_two_branches():
    assert EVENTS["workflow_dispatch"]["inputs"]["now"]["options"] == ["none", "pre", "main"]


def test_one_run_at_a_time_and_none_that_waits_is_dropped_a_go_ahead_by_hand_least_of_all():
    assert WORKFLOW["concurrency"] == {"group": "promote", "cancel-in-progress": False, "queue": "max"}


def test_it_runs_the_code_of_main_on_a_machine_of_github():
    assert JOB["runs-on"] == "ubuntu-24.04"
    checkout = next(step for step in JOB["steps"] if "actions/checkout" in step.get("uses", ""))
    assert checkout["with"] == {"ref": "main", "persist-credentials": False}


def test_the_token_of_the_job_only_writes_issues():
    assert WORKFLOW["permissions"] == {}
    assert JOB["permissions"] == {"contents": "read", "id-token": "write", "issues": "write"}
    assert STEP["env"]["ISSUES_TOKEN"] == "${{ github.token }}"


def test_the_app_s_token_comes_from_the_environment_of_main_with_no_more_than_it_needs():
    assert JOB["environment"] == {"name": "promotion", "deployment": False}
    asked = {name.removeprefix("permission-"): level for name, level in APP_TOKEN["with"].items()
             if name.startswith("permission-")}
    assert asked == {"contents": "write", "pull-requests": "write", "workflows": "write", "actions": "read",
                     "checks": "read", "statuses": "read"}
    assert STEP["env"]["GH_TOKEN"] == "${{ steps.app.outputs.token }}"
    assert STEP["env"]["APP_SLUG"] == "${{ steps.app.outputs.app-slug }}"


def test_nothing_of_an_event_is_written_into_a_command():
    assert all("${{" not in step.get("run", "") for step in JOB["steps"])
