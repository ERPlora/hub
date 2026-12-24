"""The machines the Hub's workflows run on.

The test jobs ask for ubuntu-latest, a label that GitHub's machines and ERPlora's self-hosted runners both carry, so
whichever is free first takes the job: with the self-hosted runners stopped, everything runs on GitHub's. pytest's shards
reach 10 GB, more than a small self-hosted runner gives a job: the merge queue's shards ask for the big self-hosted
runners, which carry a label of their own, but for the first QUEUE_GITHUB_SHARDS of them, and so does the merge queue's
browser smoke. Every other run's shards and smoke, and the text walk, ask for ubuntu-24.04 with the jobs that deploy,
roll back or run the nightly. No self-hosted runner carries it (nor BUILD_RUNNER's label), so those only run on GitHub's
machines."""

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
GITHUB_ONLY_TEST_JOBS = ("screens",)
MERGE_QUEUE_BIG_JOBS = ("python", "smoke")
BIG = ["self-hosted", BIG_LABEL]
GITHUB = GITHUB_ONLY_LABEL
SHARDS = 6
# The contexts the python job's runs-on reads, as the names they take in the Python the expression becomes.
EXPRESSION_NAMES = {
    "github.event_name": "event_name",
    "vars.BIG_RUNNERS": "big_runners",
    "vars.QUEUE_GITHUB_SHARDS": "queue_github_shards",
    "strategy.job-index": "job_index",
    "fromJSON": "from_json",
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


def test_every_test_job_but_pytest_and_the_browser_tests_asks_for_the_label_both_kinds_of_runner_share():
    labels = {job: spec.get("runs-on") for job, spec in jobs("test.yml")}
    for job in MERGE_QUEUE_BIG_JOBS:
        labels.pop(job)
    github_only = {job: labels.pop(job) for job in GITHUB_ONLY_TEST_JOBS}
    assert github_only == dict.fromkeys(GITHUB_ONLY_TEST_JOBS, GITHUB_ONLY_LABEL)
    assert labels == dict.fromkeys(labels, SHARED_LABEL)


def runner(job, event_name, variables, job_index=0):
    """The labels a job of test.yml asks for, as GitHub evaluates its runs-on: && and || return the operand that
    decides, like Python's and and or, and an unset repository variable reads as an empty string."""
    expression = dict(jobs("test.yml"))[job]["runs-on"].removeprefix("${{").removesuffix("}}")
    for name, python in EXPRESSION_NAMES.items():
        expression = expression.replace(name, python)
    names = {
        "event_name": event_name,
        "big_runners": variables.get("BIG_RUNNERS", ""),
        "queue_github_shards": variables.get("QUEUE_GITHUB_SHARDS", ""),
        "job_index": job_index,
        "from_json": json.loads,
    }
    return eval(expression, {"__builtins__": {}}, names)


@pytest.mark.parametrize(
    ("event_name", "variables", "runners"),
    [
        ("merge_group", {}, [BIG] * SHARDS),
        ("merge_group", {"QUEUE_GITHUB_SHARDS": "0"}, [BIG] * SHARDS),
        ("merge_group", {"QUEUE_GITHUB_SHARDS": "2"}, [GITHUB] * 2 + [BIG] * 4),
        ("merge_group", {"QUEUE_GITHUB_SHARDS": "6"}, [GITHUB] * SHARDS),
        ("merge_group", {"BIG_RUNNERS": "off"}, [GITHUB] * SHARDS),
        ("merge_group", {"BIG_RUNNERS": "off", "QUEUE_GITHUB_SHARDS": "2"}, [GITHUB] * SHARDS),
        ("push", {}, [GITHUB] * SHARDS),
        ("push", {"QUEUE_GITHUB_SHARDS": "2"}, [GITHUB] * SHARDS),
    ],
)
def test_the_merge_queue_runs_pytest_on_the_big_runners_but_its_first_queue_github_shards_and_the_rest_on_githubs(
    event_name, variables, runners
):
    assert [runner("python", event_name, variables, shard) for shard in range(SHARDS)] == runners


@pytest.mark.parametrize(
    ("event_name", "variables", "labels"),
    [
        ("merge_group", {}, BIG),
        ("merge_group", {"QUEUE_GITHUB_SHARDS": "6"}, BIG),
        ("merge_group", {"BIG_RUNNERS": "off"}, GITHUB),
        ("push", {}, GITHUB),
    ],
)
def test_the_merge_queue_runs_the_browser_smoke_on_the_big_runners_unless_switched_off_and_the_rest_on_githubs(
    event_name, variables, labels
):
    assert runner("smoke", event_name, variables) == labels


def test_only_pytest_and_the_smoke_ask_for_the_big_self_hosted_runners():
    asking = {where for where, runs_on in every_runs_on().items() if BIG_LABEL in labels_named(runs_on)}
    assert asking == {f"test.yml › {job}" for job in MERGE_QUEUE_BIG_JOBS}


def test_no_job_outside_the_tests_asks_for_a_label_a_self_hosted_runner_carries():
    others = {where: runs_on for where, runs_on in every_runs_on().items() if not where.startswith("test.yml ›")}
    assert "deploy.yml › deploy" in others and "rollback.yml › rollback" in others
    assert any(where.startswith("nightly.yml ›") for where in others)
    assert {where: runs_on for where, runs_on in others.items() if labels_named(runs_on) & SELF_HOSTED_LABELS} == {}
