"""The machines the Hub's workflows run on.

The test jobs ask for ubuntu-latest, a label that GitHub's machines and ERPlora's self-hosted runners both carry, so
whichever is free first takes the job: with the self-hosted runners stopped, everything runs on GitHub's. pytest's
shards (they reach 10 GB, more than a small self-hosted runner gives a job) ask for the machine select names: the big
self-hosted runners, which carry a label of their own, for a working branch and for the merge queue, and ubuntu-24.04
for the tests main and pre run before they deploy, or when a repository variable sends them back. The browser tests,
whose caps were measured on GitHub's machines, ask for ubuntu-24.04 with the jobs that deploy, roll back or run the
nightly: no self-hosted runner carries it (nor BUILD_RUNNER's label), so those only run on GitHub's machines."""

import json
import re
from pathlib import Path

import pytest
import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
SHARED_LABEL = "ubuntu-latest"
GITHUB_ONLY_LABEL = "ubuntu-24.04"
BIG_LABEL = "erplora-big"
# Every label a self-hosted runner of the Hub registers with, small or big.
SELF_HOSTED_LABELS = {"self-hosted", "linux", "x64", "erplora", SHARED_LABEL, BIG_LABEL}
HEAVY_JOBS = ("python",)
GITHUB_ONLY_TEST_JOBS = ("smoke", "screens")
HEAVY_RUNS_ON = "${{ fromJSON(needs.select.outputs.heavy-runner) }}"
BIG = ["self-hosted", BIG_LABEL]
GITHUB = GITHUB_ONLY_LABEL
# The contexts select's heavy-runner output reads, as the names they take in the Python the expression becomes.
EXPRESSION_NAMES = {
    "github.event_name": "event_name",
    "github.ref_name": "ref_name",
    "vars.BIG_RUNNERS": "big_runners",
    "vars.BRANCH_BIG_RUNNERS": "branch_big_runners",
    "&&": " and ",
    "||": " or ",
}


def jobs(name):
    return (yaml.safe_load((WORKFLOWS / name).read_text()).get("jobs") or {}).items()


def every_runs_on():
    return {
        f"{path.name} › {job}": spec["runs-on"]
        for path in sorted(WORKFLOWS.glob("*.yml"))
        for job, spec in jobs(path.name)
        if "runs-on" in spec
    }


def labels_named(runs_on):
    return set(runs_on) if isinstance(runs_on, list) else set(re.findall(r"[\w.-]+", runs_on))


def heavy_runner(event_name, ref_name, variables):
    """The labels pytest's shards ask for, as GitHub evaluates select's heavy-runner output: && and || return the
    operand that decides, like Python's and and or, and an unset repository variable reads as an empty string."""
    expression = dict(jobs("test.yml"))["select"]["outputs"]["heavy-runner"].removeprefix("${{").removesuffix("}}")
    for name, python in EXPRESSION_NAMES.items():
        expression = expression.replace(name, python)
    names = {
        "event_name": event_name,
        "ref_name": ref_name,
        "big_runners": variables.get("BIG_RUNNERS", ""),
        "branch_big_runners": variables.get("BRANCH_BIG_RUNNERS", ""),
    }
    return json.loads(eval(expression, {"__builtins__": {}}, names))


def test_every_test_job_but_pytest_and_the_browser_tests_asks_for_the_label_both_kinds_of_runner_share():
    labels = {job: spec.get("runs-on") for job, spec in jobs("test.yml")}
    heavy = {job: labels.pop(job) for job in HEAVY_JOBS}
    github_only = {job: labels.pop(job) for job in GITHUB_ONLY_TEST_JOBS}
    assert heavy == dict.fromkeys(HEAVY_JOBS, HEAVY_RUNS_ON)
    assert github_only == dict.fromkeys(GITHUB_ONLY_TEST_JOBS, GITHUB_ONLY_LABEL)
    assert labels == dict.fromkeys(labels, SHARED_LABEL)


@pytest.mark.parametrize(
    ("event_name", "ref_name", "variables", "labels"),
    [
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", {}, BIG),
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", {"BRANCH_BIG_RUNNERS": "off"}, BIG),
        ("merge_group", "gh-readonly-queue/main/pr-1-abc", {"BIG_RUNNERS": "off"}, GITHUB),
        ("push", "fix/1-a-branch", {}, BIG),
        ("push", "fix/1-a-branch", {"BRANCH_BIG_RUNNERS": "off"}, GITHUB),
        ("push", "fix/1-a-branch", {"BIG_RUNNERS": "off"}, GITHUB),
        ("push", "main", {}, GITHUB),
        ("push", "pre", {}, GITHUB),
        ("workflow_dispatch", "main", {}, GITHUB),
    ],
)
def test_a_working_branch_and_the_merge_queue_run_pytest_on_the_big_runners_and_the_deploy_tests_on_githubs(
    event_name, ref_name, variables, labels
):
    assert heavy_runner(event_name, ref_name, variables) == labels


def test_only_select_names_the_big_self_hosted_runners_and_only_pytest_reads_it():
    naming = {path.name for path in WORKFLOWS.glob("*.yml") if BIG_LABEL in path.read_text()}
    assert naming == {"test.yml"}
    assert BIG_LABEL in dict(jobs("test.yml"))["select"]["outputs"]["heavy-runner"]
    asking = {where for where, runs_on in every_runs_on().items() if "heavy-runner" in str(runs_on)}
    assert asking == {f"test.yml › {job}" for job in HEAVY_JOBS}


def test_no_job_outside_the_tests_asks_for_a_label_a_self_hosted_runner_carries():
    others = {where: runs_on for where, runs_on in every_runs_on().items() if not where.startswith("test.yml ›")}
    assert "deploy.yml › deploy" in others and "rollback.yml › rollback" in others
    assert any(where.startswith("nightly.yml ›") for where in others)
    assert {where: runs_on for where, runs_on in others.items() if labels_named(runs_on) & SELF_HOSTED_LABELS} == {}
