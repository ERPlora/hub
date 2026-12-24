"""The machines the Hub's workflows run on.

The test jobs ask for ubuntu-latest, a label that GitHub's machines and ERPlora's self-hosted runners both carry, so
whichever is free first takes the job: with the self-hosted runners stopped, everything runs on GitHub's. pytest's shards
reach 10 GB, more than a small self-hosted runner gives a job: the merge queue's shards ask for the big self-hosted
runners, which carry a label of their own, and every other run's shards, like the browser tests, which run against a
cap measured on GitHub's machines, ask for ubuntu-24.04 with the jobs that deploy, roll back or run the nightly. No
self-hosted runner carries it (nor BUILD_RUNNER's label), so those only run on GitHub's machines."""

import re
from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
SHARED_LABEL = "ubuntu-latest"
GITHUB_ONLY_LABEL = "ubuntu-24.04"
BIG_LABEL = "erplora-big"
# Every label a self-hosted runner of the Hub registers with, small or big.
SELF_HOSTED_LABELS = {"self-hosted", "linux", "x64", "erplora", SHARED_LABEL, BIG_LABEL}
GITHUB_ONLY_TEST_JOBS = ("smoke", "screens")
PYTEST_RUNNER = (
    "${{ github.event_name == 'merge_group' && vars.BIG_RUNNERS != 'off'"
    " && fromJSON('[\"self-hosted\", \"erplora-big\"]') || 'ubuntu-24.04' }}"
)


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
    labels.pop("python")
    github_only = {job: labels.pop(job) for job in GITHUB_ONLY_TEST_JOBS}
    assert github_only == dict.fromkeys(GITHUB_ONLY_TEST_JOBS, GITHUB_ONLY_LABEL)
    assert labels == dict.fromkeys(labels, SHARED_LABEL)


def test_the_merge_queue_runs_pytest_on_the_big_self_hosted_runners_unless_switched_off_and_the_rest_on_githubs():
    assert dict(jobs("test.yml"))["python"]["runs-on"] == PYTEST_RUNNER


def test_only_pytest_asks_for_the_big_self_hosted_runners():
    asking = {where for where, runs_on in every_runs_on().items() if BIG_LABEL in labels_named(runs_on)}
    assert asking == {"test.yml › python"}


def test_no_job_outside_the_tests_asks_for_a_label_a_self_hosted_runner_carries():
    others = {where: runs_on for where, runs_on in every_runs_on().items() if not where.startswith("test.yml ›")}
    assert "deploy.yml › deploy" in others and "rollback.yml › rollback" in others
    assert any(where.startswith("nightly.yml ›") for where in others)
    assert {where: runs_on for where, runs_on in others.items() if labels_named(runs_on) & SELF_HOSTED_LABELS} == {}
