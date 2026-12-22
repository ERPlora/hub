"""The machine the Hub's test jobs run on.

ci.yml (every working branch and the merge queue) runs them on the self-hosted runners the repository variable
TEST_RUNNER names, as JSON for runs-on, and on GitHub's ubuntu-24.04 when it is empty: emptying it is the way back,
without a change to the workflows. A pull request from a fork never gets a self-hosted runner, which would run its code
on our machine. deploy.yml tests main and pre on GitHub's machines, leaving the self-hosted ones to the merge queue."""

from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
GITHUB_RUNNER = '"ubuntu-24.04"'


def load(name):
    document = yaml.safe_load((WORKFLOWS / f"{name}.yml").read_text())
    # PyYAML reads the key `on` as True.
    document["on"] = document.get("on", document.pop(True, None))
    return document


def test_every_job_of_the_tests_runs_on_the_machine_its_caller_picks():
    jobs = load("test")["jobs"]
    assert {name: job.get("runs-on") for name, job in jobs.items()} == dict.fromkeys(
        jobs, "${{ fromJSON(inputs.runner) }}"
    )


def test_the_tests_run_on_githubs_ubuntu_unless_the_caller_picks_another_machine():
    runner = load("test")["on"]["workflow_call"]["inputs"]["runner"]
    assert (runner["type"], runner["default"]) == ("string", GITHUB_RUNNER)


def test_ci_runs_them_where_the_repository_variable_says_and_a_fork_always_on_github():
    assert load("ci")["jobs"]["test"]["with"]["runner"] == (
        f"${{{{ github.event.pull_request.head.repo.fork && '{GITHUB_RUNNER}' || vars.TEST_RUNNER || '{GITHUB_RUNNER}' }}}}"
    )


def test_deploy_tests_main_and_pre_on_githubs_machines():
    assert "runner" not in (load("deploy")["jobs"]["test"].get("with") or {})
