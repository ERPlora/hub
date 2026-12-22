"""The machines the Hub's workflows run on.

The test jobs ask for ubuntu-latest, a label that GitHub's machines and ERPlora's self-hosted runners both carry, so
whichever is free first takes the job: with the self-hosted runners stopped, everything runs on GitHub's. pytest's shards
reach 10 GB, more than a self-hosted runner gives a job, and the browser tests run against a cap measured on GitHub's
machines, which the self-hosted ones, shared with other work, overrun: they ask for ubuntu-24.04 with the jobs that
deploy, roll back or run the nightly. No self-hosted runner carries it (nor BUILD_RUNNER's label), so those only run on
GitHub's machines."""

from pathlib import Path

import yaml

WORKFLOWS = Path(__file__).resolve().parents[1] / ".github" / "workflows"
SHARED_LABEL = "ubuntu-latest"
GITHUB_ONLY_LABEL = "ubuntu-24.04"
GITHUB_ONLY_TEST_JOBS = ("python", "smoke", "screens")


def jobs(name):
    return (yaml.safe_load((WORKFLOWS / name).read_text()).get("jobs") or {}).items()


def test_every_test_job_but_pytest_and_the_browser_tests_asks_for_the_label_both_kinds_of_runner_share():
    labels = {job: spec.get("runs-on") for job, spec in jobs("test.yml")}
    github_only = {job: labels.pop(job) for job in GITHUB_ONLY_TEST_JOBS}
    assert github_only == dict.fromkeys(GITHUB_ONLY_TEST_JOBS, GITHUB_ONLY_LABEL)
    assert labels == dict.fromkeys(labels, SHARED_LABEL)


def test_no_other_job_can_land_on_a_self_hosted_runner():
    others = {
        f"{path.name} › {job}": spec.get("runs-on")
        for path in sorted(WORKFLOWS.glob("*.yml"))
        if path.name != "test.yml"
        for job, spec in jobs(path.name)
        if "runs-on" in spec
    }
    assert "deploy.yml › deploy" in others and "rollback.yml › rollback" in others
    assert {where: label for where, label in others.items() if SHARED_LABEL in str(label)} == {}
